"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import {
  generateRecurringOccurrencesForUser,
  mapRecurrenceRuleRow,
} from "@/lib/services/recurrence.service";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateInTimezone } from "@/lib/utils/date";
import {
  getIsoWeekday,
  getNextOccurrenceDate,
} from "@/lib/utils/recurrence";
import {
  createRecurrenceRuleSchema,
  deleteRecurrenceRuleSchema,
  toggleRecurrenceRuleSchema,
  updateRecurrenceRuleSchema,
  type CreateRecurrenceRuleInput,
  type DeleteRecurrenceRuleInput,
  type ToggleRecurrenceRuleInput,
  type UpdateRecurrenceRuleInput,
} from "@/lib/validations/end-note";
import type { RecurrenceRuleRecord } from "@/types/end-note";

export interface RecurrenceActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

const RULE_SELECT_COLUMNS =
  "id, user_id, template_task_id, title, description, category, priority, frequency, interval_count, weekdays, day_of_month, start_date, end_date, timezone, is_active, last_generated_date, next_generation_at, created_at, updated_at";

function normalizeWeekdays(
  frequency: CreateRecurrenceRuleInput["frequency"],
  weekdays: number[] | null | undefined,
  startDate: string
): number[] | null {
  if (frequency !== "weekly") return null;
  const cleaned = Array.from(new Set(weekdays ?? []))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  return cleaned.length > 0 ? cleaned : [getIsoWeekday(startDate)];
}

function normalizeDayOfMonth(
  frequency: CreateRecurrenceRuleInput["frequency"],
  dayOfMonth: number | null | undefined,
  startDate: string
): number | null {
  if (frequency !== "monthly" && frequency !== "yearly") return null;
  if (dayOfMonth && dayOfMonth >= 1 && dayOfMonth <= 31) return dayOfMonth;
  const day = Number(startDate.split("-")[2]);
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
}

export async function createRecurrenceRuleAction(
  input: CreateRecurrenceRuleInput
): Promise<
  RecurrenceActionResult<{
    rule: RecurrenceRuleRecord;
    generatedCount: number;
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createRecurrenceRuleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurrence rule.",
    };
  }

  const d = parsed.data;
  const profile = await resolveUserProfileContext(user);
  const todayDate = getLocalDateInTimezone(profile.timezone);
  const weekdays = normalizeWeekdays(d.frequency, d.weekdays, d.startDate);
  const dayOfMonth = normalizeDayOfMonth(
    d.frequency,
    d.dayOfMonth,
    d.startDate
  );

  const nextDate = getNextOccurrenceDate(
    {
      frequency: d.frequency,
      intervalCount: d.intervalCount,
      weekdays,
      dayOfMonth,
      startDate: d.startDate,
      endDate: d.endDate ?? null,
    },
    todayDate
  );

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recurrence_rules")
    .insert({
      user_id: user.id,
      title: d.title,
      description: d.description?.trim() || null,
      priority: d.priority,
      frequency: d.frequency,
      interval_count: d.intervalCount,
      weekdays,
      day_of_month: dayOfMonth,
      start_date: d.startDate,
      end_date: d.endDate ?? null,
      timezone: profile.timezone,
      is_active: true,
      next_generation_at: nextDate ? `${nextDate}T00:00:00Z` : null,
    })
    .select(RULE_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Unable to create recurring task.",
    };
  }

  const { generatedCount } = await generateRecurringOccurrencesForUser({
    userId: user.id,
    todayDate,
    targetDate: todayDate,
    timezone: profile.timezone,
  });

  // Re-read rule so last_generated_date reflects any immediate generation
  const { data: refreshed } = await supabase
    .from("recurrence_rules")
    .select(RULE_SELECT_COLUMNS)
    .eq("id", data.id as string)
    .eq("user_id", user.id)
    .single();

  const rule = mapRecurrenceRuleRow(
    ((refreshed ?? data) as unknown) as Parameters<
      typeof mapRecurrenceRuleRow
    >[0]
  );

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return {
    success: true,
    data: { rule, generatedCount },
  };
}

export async function updateRecurrenceRuleAction(
  input: UpdateRecurrenceRuleInput
): Promise<RecurrenceActionResult<{ rule: RecurrenceRuleRecord }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateRecurrenceRuleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurrence rule update.",
    };
  }

  const d = parsed.data;
  const profile = await resolveUserProfileContext(user);
  const todayDate = getLocalDateInTimezone(profile.timezone);
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("recurrence_rules")
    .select("id, is_active")
    .eq("id", d.ruleId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { success: false, error: "Recurring rule not found." };
  }

  const weekdays = normalizeWeekdays(d.frequency, d.weekdays, d.startDate);
  const dayOfMonth = normalizeDayOfMonth(
    d.frequency,
    d.dayOfMonth,
    d.startDate
  );

  const nextDate = getNextOccurrenceDate(
    {
      frequency: d.frequency,
      intervalCount: d.intervalCount,
      weekdays,
      dayOfMonth,
      startDate: d.startDate,
      endDate: d.endDate ?? null,
    },
    todayDate
  );

  const { data: updatedRow, error: updateErr } = await supabase
    .from("recurrence_rules")
    .update({
      title: d.title,
      description: d.description?.trim() || null,
      priority: d.priority,
      frequency: d.frequency,
      interval_count: d.intervalCount,
      weekdays,
      day_of_month: dayOfMonth,
      start_date: d.startDate,
      end_date: d.endDate ?? null,
      next_generation_at: nextDate ? `${nextDate}T00:00:00Z` : null,
    })
    .eq("id", d.ruleId)
    .eq("user_id", user.id)
    .select(RULE_SELECT_COLUMNS)
    .single();

  if (updateErr || !updatedRow) {
    return {
      success: false,
      error: updateErr?.message ?? "Unable to update recurring rule.",
    };
  }

  // Propagate title, notes, and priority to matching uncompleted occurrences
  let actQuery = supabase
    .from("daily_activities")
    .select("id, task_id")
    .eq("user_id", user.id)
    .eq("recurrence_rule_id", d.ruleId)
    .in("status", ["pending", "in_progress"])
    .is("archived_at", null);

  if (d.editScope === "future_only") {
    actQuery = actQuery.gt("scheduled_date", todayDate);
  }

  const { data: matchingActivities } = await actQuery;
  const activityIds = (matchingActivities ?? []).map((a) => a.id as string);
  const taskIds = (matchingActivities ?? [])
    .map((a) => a.task_id as string | null)
    .filter((id): id is string => Boolean(id));

  if (activityIds.length > 0) {
    await supabase
      .from("daily_activities")
      .update({
        title: d.title,
        notes: d.description?.trim() || null,
        priority: d.priority,
      })
      .eq("user_id", user.id)
      .in("id", activityIds);
  }

  if (taskIds.length > 0) {
    await supabase
      .from("tasks")
      .update({
        title: d.title,
        description: d.description?.trim() || null,
        priority: d.priority,
      })
      .eq("user_id", user.id)
      .in("id", taskIds);
  }

  if (existing.is_active) {
    await generateRecurringOccurrencesForUser({
      userId: user.id,
      todayDate,
      targetDate: todayDate,
      timezone: profile.timezone,
    });
  }

  const rule = mapRecurrenceRuleRow(
    (updatedRow as unknown) as Parameters<typeof mapRecurrenceRuleRow>[0]
  );

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return { success: true, data: { rule } };
}

export async function toggleRecurrenceRuleAction(
  input: ToggleRecurrenceRuleInput
): Promise<RecurrenceActionResult<{ rule: RecurrenceRuleRecord }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = toggleRecurrenceRuleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid toggle request.",
    };
  }

  const { ruleId, isActive } = parsed.data;
  const profile = await resolveUserProfileContext(user);
  const todayDate = getLocalDateInTimezone(profile.timezone);
  const supabase = await createClient();

  const { data: updatedRow, error } = await supabase
    .from("recurrence_rules")
    .update({ is_active: isActive })
    .eq("id", ruleId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .select(RULE_SELECT_COLUMNS)
    .single();

  if (error || !updatedRow) {
    return {
      success: false,
      error: error?.message ?? "Unable to update recurring rule status.",
    };
  }

  if (isActive) {
    await generateRecurringOccurrencesForUser({
      userId: user.id,
      todayDate,
      targetDate: todayDate,
      timezone: profile.timezone,
    });
  }

  const rule = mapRecurrenceRuleRow(
    (updatedRow as unknown) as Parameters<typeof mapRecurrenceRuleRow>[0]
  );

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return { success: true, data: { rule } };
}

export async function deleteRecurrenceRuleAction(
  input: DeleteRecurrenceRuleInput
): Promise<RecurrenceActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = deleteRecurrenceRuleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid delete request.",
    };
  }

  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const { error } = await supabase
    .from("recurrence_rules")
    .update({
      is_active: false,
      archived_at: nowIso,
    })
    .eq("id", parsed.data.ruleId)
    .eq("user_id", user.id)
    .is("archived_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return { success: true };
}
