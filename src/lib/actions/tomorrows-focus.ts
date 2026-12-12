"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  carryForwardActivityToDate,
  ensureDailyNoteForDate,
} from "@/lib/services/end-note.service";
import { resolveUserProfileSummary } from "@/lib/services/profile.service";
import { getTomorrowsFocusSeed } from "@/lib/services/tomorrows-focus.service";
import { createClient } from "@/lib/supabase/server";
import { addDaysToIsoDate, getLocalDateInTimezone } from "@/lib/utils/date";
import {
  assignExistingTaskSchema,
  carryForwardToTomorrowSchema,
  createTomorrowTaskSchema,
  reorderFocusPrioritiesSchema,
  rescheduleActivityDateSchema,
  saveTomorrowIntentionSchema,
  toggleFocusPrioritySchema,
  type AssignExistingTaskInput,
  type CreateTomorrowTaskInput,
  type SaveTomorrowIntentionInput,
} from "@/lib/validations/tomorrows-focus";
import type { DailyActivityRecord } from "@/types/end-note";
import type { TomorrowsFocusSeed } from "@/types/tomorrows-focus";

export interface TomorrowsFocusActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

const MAX_TOP_PRIORITIES = 3;

function revalidateFocusPaths() {
  revalidatePath("/tomorrows-focus");
  revalidatePath("/home");
  revalidatePath("/tasks");
  revalidatePath("/end-note");
}

async function countFocusPrioritiesForDate(
  userId: string,
  targetDate: string
): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("daily_activities")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("scheduled_date", targetDate)
    .eq("is_focus", true)
    .is("archived_at", null)
    .neq("status", "cancelled");
  return count ?? 0;
}

async function getNextSortOrder(
  userId: string,
  targetDate: string,
  isFocus: boolean
): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("daily_activities")
    .select("sort_order")
    .eq("user_id", userId)
    .eq("scheduled_date", targetDate)
    .eq("is_focus", isFocus)
    .is("archived_at", null)
    .order("sort_order", { ascending: false })
    .limit(1);

  const maxOrder = Number(data?.[0]?.sort_order ?? 0);
  return maxOrder + 1;
}

export async function getTomorrowsFocusSeedAction(
  selectedDate: string
): Promise<TomorrowsFocusActionResult<TomorrowsFocusSeed>> {
  const user = await requireAuthenticatedUser("/login");
  const profile = await resolveUserProfileSummary(user);
  const todayDate = getLocalDateInTimezone(profile.timezone);
  const defaultTomorrowDate = addDaysToIsoDate(todayDate, 1);

  const seed = await getTomorrowsFocusSeed({
    userId: user.id,
    selectedDate,
    todayDate,
    defaultTomorrowDate,
    timezone: profile.timezone,
  });

  return { success: true, data: seed };
}

export async function saveTomorrowIntentionAction(
  input: SaveTomorrowIntentionInput
): Promise<TomorrowsFocusActionResult<{ dailyNoteId: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = saveTomorrowIntentionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid intention note.",
    };
  }

  const profile = await resolveUserProfileSummary(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    parsed.data.targetDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize daily note for this date.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("daily_notes")
    .update({
      overall_summary: parsed.data.intentionNote || null,
    })
    .eq("id", note.id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateFocusPaths();
  return { success: true, data: { dailyNoteId: note.id } };
}

export async function createTomorrowTaskAction(
  input: CreateTomorrowTaskInput
): Promise<TomorrowsFocusActionResult<DailyActivityRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createTomorrowTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task details.",
    };
  }

  const d = parsed.data;
  if (d.isFocus) {
    const focusCount = await countFocusPrioritiesForDate(user.id, d.targetDate);
    if (focusCount >= MAX_TOP_PRIORITIES) {
      return {
        success: false,
        error:
          "Top 3 priorities are already full for this date. Demote or remove one first, or add as an additional task.",
      };
    }
  }

  const profile = await resolveUserProfileSummary(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    d.targetDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize daily note for this date.",
    };
  }

  const supabase = await createClient();

  const { data: taskRow, error: taskErr } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: d.title,
      description: d.notes || null,
      priority: d.priority,
      status: "pending",
      source: "end_note",
      original_scheduled_date: d.targetDate,
      current_scheduled_date: d.targetDate,
    })
    .select("id, original_scheduled_date")
    .single();

  if (taskErr || !taskRow) {
    return {
      success: false,
      error: taskErr?.message ?? "Unable to create task.",
    };
  }

  const taskId = taskRow.id as string;
  const sortOrder = await getNextSortOrder(user.id, d.targetDate, d.isFocus);

  const { data: actRow, error: actErr } = await supabase
    .from("daily_activities")
    .insert({
      user_id: user.id,
      daily_note_id: note.id,
      task_id: taskId,
      title: d.title,
      notes: d.notes || null,
      activity_kind: "planned",
      section_key: "todays_plan",
      scheduled_date: d.targetDate,
      priority: d.priority,
      status: "pending",
      is_focus: d.isFocus,
      sort_order: sortOrder,
    })
    .select("*")
    .single();

  if (actErr || !actRow) {
    return {
      success: false,
      error: actErr?.message ?? "Unable to schedule task.",
    };
  }

  await supabase.from("task_history").insert({
    user_id: user.id,
    task_id: taskId,
    daily_activity_id: actRow.id as string,
    event_type: "created",
    to_date: d.targetDate,
    new_status: "pending",
    new_priority: d.priority,
    reason: "Planned in Tomorrow's Focus",
  });

  revalidateFocusPaths();

  return {
    success: true,
    data: {
      id: actRow.id as string,
      dailyNoteId: actRow.daily_note_id as string,
      taskId,
      recurrenceRuleId: null,
      occurrenceKey: null,
      carriedFromActivityId: null,
      title: actRow.title as string,
      notes: (actRow.notes as string | null) ?? "",
      activityKind: "planned",
      sectionKey: actRow.section_key as string,
      scheduledDate: actRow.scheduled_date as string,
      priority: actRow.priority as DailyActivityRecord["priority"],
      status: actRow.status as DailyActivityRecord["status"],
      isFocus: Boolean(actRow.is_focus),
      sortOrder: Number(actRow.sort_order ?? 0),
      completedAt: null,
      createdAt: actRow.created_at as string,
      updatedAt: actRow.updated_at as string,
      originalScheduledDate: taskRow.original_scheduled_date as string,
      postponementCount: 0,
    },
  };
}

export async function assignExistingTaskToDateAction(
  input: AssignExistingTaskInput
): Promise<TomorrowsFocusActionResult<DailyActivityRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = assignExistingTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task selection.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const { data: taskRow, error: taskErr } = await supabase
    .from("tasks")
    .select(
      "id, title, description, priority, status, current_scheduled_date, original_scheduled_date, postponement_count"
    )
    .eq("id", d.taskId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (taskErr || !taskRow) {
    return { success: false, error: "Task not found." };
  }

  // Prevent duplicate activity for same task on targetDate
  const { data: existingAct } = await supabase
    .from("daily_activities")
    .select("id")
    .eq("user_id", user.id)
    .eq("task_id", d.taskId)
    .eq("scheduled_date", d.targetDate)
    .is("archived_at", null)
    .maybeSingle();

  if (existingAct) {
    return {
      success: false,
      error: "This task is already planned for this date.",
    };
  }

  if (d.isFocus) {
    const focusCount = await countFocusPrioritiesForDate(user.id, d.targetDate);
    if (focusCount >= MAX_TOP_PRIORITIES) {
      return {
        success: false,
        error:
          "Top 3 priorities are already full for this date. Demote one first or add as an additional task.",
      };
    }
  }

  const profile = await resolveUserProfileSummary(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    d.targetDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize daily note for this date.",
    };
  }

  const fromDate = taskRow.current_scheduled_date as string;
  const nextPostponementCount =
    d.targetDate > fromDate
      ? Number(taskRow.postponement_count ?? 0) + 1
      : Number(taskRow.postponement_count ?? 0);

  await supabase
    .from("tasks")
    .update({
      current_scheduled_date: d.targetDate,
      status: "pending",
      completed_at: null,
      postponement_count: nextPostponementCount,
    })
    .eq("id", d.taskId)
    .eq("user_id", user.id);

  const sortOrder = await getNextSortOrder(user.id, d.targetDate, d.isFocus);

  const { data: actRow, error: actErr } = await supabase
    .from("daily_activities")
    .insert({
      user_id: user.id,
      daily_note_id: note.id,
      task_id: d.taskId,
      title: taskRow.title as string,
      notes: (taskRow.description as string | null) ?? null,
      activity_kind: "planned",
      section_key: "todays_plan",
      scheduled_date: d.targetDate,
      priority: taskRow.priority as string,
      status: "pending",
      is_focus: d.isFocus,
      sort_order: sortOrder,
    })
    .select("*")
    .single();

  if (actErr || !actRow) {
    return {
      success: false,
      error: actErr?.message ?? "Unable to schedule existing task.",
    };
  }

  await supabase.from("task_history").insert({
    user_id: user.id,
    task_id: d.taskId,
    daily_activity_id: actRow.id as string,
    event_type: "rescheduled",
    from_date: fromDate,
    to_date: d.targetDate,
    previous_status: taskRow.status as string,
    new_status: "pending",
    reason: "Scheduled in Tomorrow's Focus",
  });

  revalidateFocusPaths();

  return {
    success: true,
    data: {
      id: actRow.id as string,
      dailyNoteId: actRow.daily_note_id as string,
      taskId: d.taskId,
      recurrenceRuleId: null,
      occurrenceKey: null,
      carriedFromActivityId: null,
      title: actRow.title as string,
      notes: (actRow.notes as string | null) ?? "",
      activityKind: "planned",
      sectionKey: actRow.section_key as string,
      scheduledDate: actRow.scheduled_date as string,
      priority: actRow.priority as DailyActivityRecord["priority"],
      status: actRow.status as DailyActivityRecord["status"],
      isFocus: Boolean(actRow.is_focus),
      sortOrder: Number(actRow.sort_order ?? 0),
      completedAt: null,
      createdAt: actRow.created_at as string,
      updatedAt: actRow.updated_at as string,
      originalScheduledDate: taskRow.original_scheduled_date as string,
      postponementCount: nextPostponementCount,
    },
  };
}

export async function toggleFocusPriorityAction(input: {
  activityId: string;
  isFocus: boolean;
}): Promise<TomorrowsFocusActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = toggleFocusPrioritySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid priority toggle request." };
  }

  const supabase = await createClient();
  const { data: current, error: fetchErr } = await supabase
    .from("daily_activities")
    .select("id, scheduled_date, is_focus")
    .eq("id", parsed.data.activityId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !current) {
    return { success: false, error: "Activity not found." };
  }

  if (parsed.data.isFocus && !current.is_focus) {
    const focusCount = await countFocusPrioritiesForDate(
      user.id,
      current.scheduled_date as string
    );
    if (focusCount >= MAX_TOP_PRIORITIES) {
      return {
        success: false,
        error:
          "You already have 3 Top Priorities for this date. Demote one before promoting another.",
      };
    }
  }

  const nextSortOrder = await getNextSortOrder(
    user.id,
    current.scheduled_date as string,
    parsed.data.isFocus
  );

  const { error } = await supabase
    .from("daily_activities")
    .update({
      is_focus: parsed.data.isFocus,
      sort_order: nextSortOrder,
    })
    .eq("id", parsed.data.activityId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateFocusPaths();
  return { success: true };
}

export async function reorderFocusPrioritiesAction(input: {
  targetDate: string;
  orderedIds: string[];
}): Promise<TomorrowsFocusActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = reorderFocusPrioritiesSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid reorder payload." };
  }

  const supabase = await createClient();

  await Promise.all(
    parsed.data.orderedIds.map((id, index) =>
      supabase
        .from("daily_activities")
        .update({ sort_order: index + 1 })
        .eq("id", id)
        .eq("user_id", user.id)
        .eq("scheduled_date", parsed.data.targetDate)
    )
  );

  revalidateFocusPaths();
  return { success: true };
}

export async function rescheduleTomorrowActivityAction(input: {
  activityId: string;
  newDate: string;
}): Promise<TomorrowsFocusActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = rescheduleActivityDateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid target date." };
  }

  const { activityId, newDate } = parsed.data;
  const supabase = await createClient();
  const profile = await resolveUserProfileSummary(user);

  const { data: act, error: actErr } = await supabase
    .from("daily_activities")
    .select("id, task_id, scheduled_date, status")
    .eq("id", activityId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (actErr || !act) {
    return { success: false, error: "Planned item not found." };
  }

  const currentDate = act.scheduled_date as string;
  if (newDate === currentDate) {
    return { success: true };
  }

  // If moving forward, reuse carryForwardActivityToDate (preserves history & prevents duplicates)
  if (newDate > currentDate) {
    const res = await carryForwardActivityToDate({
      userId: user.id,
      activityId,
      targetDate: newDate,
      timezone: profile.timezone,
      reason: "Rescheduled from Tomorrow's Focus",
    });
    if (!res.success) {
      return { success: false, error: res.error ?? "Failed to reschedule." };
    }
    revalidateFocusPaths();
    return { success: true };
  }

  // Moving to an earlier upcoming date: check duplicate task on newDate
  const taskId = act.task_id as string | null;
  if (taskId) {
    const { data: dup } = await supabase
      .from("daily_activities")
      .select("id")
      .eq("user_id", user.id)
      .eq("task_id", taskId)
      .eq("scheduled_date", newDate)
      .is("archived_at", null)
      .maybeSingle();

    if (dup) {
      return {
        success: false,
        error: "This task is already scheduled on that date.",
      };
    }
  }

  const { note: targetNote, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    newDate,
    profile.timezone
  );

  if (!persistenceReady || !targetNote) {
    return {
      success: false,
      error: "Unable to initialize daily note for the target date.",
    };
  }

  const { error: moveErr } = await supabase
    .from("daily_activities")
    .update({
      daily_note_id: targetNote.id,
      scheduled_date: newDate,
      is_focus: false,
    })
    .eq("id", activityId)
    .eq("user_id", user.id);

  if (moveErr) {
    return { success: false, error: moveErr.message };
  }

  if (taskId) {
    await supabase
      .from("tasks")
      .update({ current_scheduled_date: newDate })
      .eq("id", taskId)
      .eq("user_id", user.id);

    await supabase.from("task_history").insert({
      user_id: user.id,
      task_id: taskId,
      daily_activity_id: activityId,
      event_type: "rescheduled",
      from_date: currentDate,
      to_date: newDate,
      reason: "Rescheduled in Tomorrow's Focus",
    });
  }

  revalidateFocusPaths();
  return { success: true };
}

export async function carryForwardToTomorrowAction(input: {
  activityIds: string[];
  targetDate: string;
}): Promise<
  TomorrowsFocusActionResult<{ movedCount: number; skippedCount: number }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = carryForwardToTomorrowSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Select at least one task.",
    };
  }

  const profile = await resolveUserProfileSummary(user);
  let movedCount = 0;
  let skippedCount = 0;

  for (const activityId of parsed.data.activityIds) {
    const res = await carryForwardActivityToDate({
      userId: user.id,
      activityId,
      targetDate: parsed.data.targetDate,
      timezone: profile.timezone,
      reason: "Carried forward to Tomorrow's Focus",
    });

    if (res.success) {
      movedCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  if (movedCount === 0 && skippedCount > 0) {
    return {
      success: false,
      error:
        "Selected tasks could not be carried forward (target date must be after their scheduled date).",
    };
  }

  revalidateFocusPaths();
  return {
    success: true,
    data: { movedCount, skippedCount },
  };
}
