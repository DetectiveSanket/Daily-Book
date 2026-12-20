import { isSupabaseConfigured } from "@/lib/env";
import { ensureDailyNoteForDate } from "@/lib/services/end-note.service";
import { createClient } from "@/lib/supabase/server";
import {
  addCalendarDays,
  buildRecurrenceOccurrenceKey,
  doesRuleMatchDate,
  getNextOccurrenceDate,
  getScheduledDatesInRange,
} from "@/lib/utils/recurrence";
import type {
  ActivityPriority,
  RecurrenceFrequency,
  RecurrenceRuleRecord,
} from "@/types/end-note";

interface RecurrenceRuleRow {
  id: string;
  user_id: string;
  template_task_id: string | null;
  title: string;
  description: string | null;
  category: string | null;
  priority: ActivityPriority;
  frequency: RecurrenceFrequency;
  interval_count: number;
  weekdays: number[] | null;
  day_of_month: number | null;
  start_date: string;
  end_date: string | null;
  timezone: string;
  is_active: boolean;
  last_generated_date: string | null;
  next_generation_at: string | null;
  created_at: string;
  updated_at: string;
}

const RULE_SELECT_COLUMNS =
  "id, user_id, template_task_id, title, description, category, priority, frequency, interval_count, weekdays, day_of_month, start_date, end_date, timezone, is_active, last_generated_date, next_generation_at, created_at, updated_at";

export function mapRecurrenceRuleRow(
  row: RecurrenceRuleRow
): RecurrenceRuleRecord {
  return {
    id: row.id,
    userId: row.user_id,
    templateTaskId: row.template_task_id,
    title: row.title,
    description: row.description ?? "",
    category: row.category,
    priority: row.priority,
    frequency: row.frequency,
    intervalCount: Number(row.interval_count ?? 1),
    weekdays: Array.isArray(row.weekdays)
      ? row.weekdays.map((d) => Number(d))
      : null,
    dayOfMonth:
      row.day_of_month !== null && row.day_of_month !== undefined
        ? Number(row.day_of_month)
        : null,
    startDate: row.start_date,
    endDate: row.end_date,
    timezone: row.timezone,
    isActive: Boolean(row.is_active),
    lastGeneratedDate: row.last_generated_date,
    nextGenerationAt: row.next_generation_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listRecurrenceRulesForUser(
  userId: string
): Promise<RecurrenceRuleRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("recurrence_rules")
    .select(RULE_SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("archived_at", null)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return (data as RecurrenceRuleRow[]).map(mapRecurrenceRuleRow);
}

/**
 * Computes candidate dates to generate for a rule, covering missed dates up to
 * `todayDate` (capped at 30 days back) plus `targetDate` if it is in the future.
 */
export function computeGenerationCandidateDates(
  rule: RecurrenceRuleRecord,
  todayDate: string,
  targetDate: string
): string[] {
  if (!rule.isActive) return [];

  const catchUpFloor = addCalendarDays(todayDate, -30);
  const afterLast = rule.lastGeneratedDate
    ? addCalendarDays(rule.lastGeneratedDate, 1)
    : rule.startDate;
  const fromDate = afterLast > catchUpFloor ? afterLast : catchUpFloor;

  const dates = new Set<string>(
    getScheduledDatesInRange(rule, fromDate, todayDate)
  );

  if (targetDate > todayDate && doesRuleMatchDate(rule, targetDate)) {
    dates.add(targetDate);
  }

  return Array.from(dates).sort((a, b) => a.localeCompare(b));
}

/**
 * Idempotently generates daily_activities (and canonical tasks + task_history)
 * for all active recurrence rules of `userId` for missed dates up to `todayDate`
 * and for `targetDate` if in the future.
 *
 * Duplicate prevention relies on:
 *  1) Checking existing `occurrence_key` rows (including completed/archived)
 *  2) DB unique partial index `daily_activities_occurrence_uidx` on
 *     `(user_id, occurrence_key)` to stay safe under concurrent requests.
 */
export async function generateRecurringOccurrencesForUser(params: {
  userId: string;
  todayDate: string;
  targetDate: string;
  timezone: string;
  prefetchedRules?: RecurrenceRuleRecord[];
  knownNoteIdsByDate?: ReadonlyMap<string, string>;
}): Promise<{ generatedCount: number }> {
  const {
    userId,
    todayDate,
    targetDate,
    timezone,
    prefetchedRules,
    knownNoteIdsByDate,
  } = params;
  if (!isSupabaseConfigured()) return { generatedCount: 0 };

  const horizonEnd = targetDate > todayDate ? targetDate : todayDate;

  let rules: RecurrenceRuleRecord[];
  if (prefetchedRules) {
    rules = prefetchedRules.filter(
      (r) => r.isActive && r.startDate <= horizonEnd
    );
  } else {
    const supabase = await createClient();
    const { data: rulesData, error: rulesErr } = await supabase
      .from("recurrence_rules")
      .select(RULE_SELECT_COLUMNS)
      .eq("user_id", userId)
      .eq("is_active", true)
      .is("archived_at", null)
      .lte("start_date", horizonEnd);

    if (rulesErr || !rulesData || rulesData.length === 0) {
      return { generatedCount: 0 };
    }
    rules = (rulesData as RecurrenceRuleRow[]).map(mapRecurrenceRuleRow);
  }

  if (rules.length === 0) {
    return { generatedCount: 0 };
  }

  const planByRule = new Map<
    string,
    { rule: RecurrenceRuleRecord; dates: string[] }
  >();
  const allCandidateKeys: string[] = [];

  for (const rule of rules) {
    const dates = computeGenerationCandidateDates(rule, todayDate, targetDate);
    if (dates.length === 0) continue;
    planByRule.set(rule.id, { rule, dates });
    for (const d of dates) {
      allCandidateKeys.push(buildRecurrenceOccurrenceKey(rule.id, d));
    }
  }

  if (allCandidateKeys.length === 0) {
    return { generatedCount: 0 };
  }

  const supabase = await createClient();

  // Query all existing rows with these occurrence keys (including completed/archived)
  // so completed or previously generated occurrences are never regenerated.
  const existingKeys = new Set<string>();
  const { data: existingRows } = await supabase
    .from("daily_activities")
    .select("occurrence_key")
    .eq("user_id", userId)
    .in("occurrence_key", allCandidateKeys);

  for (const row of (existingRows ?? []) as Array<{
    occurrence_key: string | null;
  }>) {
    if (row.occurrence_key) {
      existingKeys.add(row.occurrence_key);
    }
  }

  const noteCache = new Map<string, string>(knownNoteIdsByDate);
  let generatedCount = 0;

  for (const { rule, dates } of planByRule.values()) {
    let latestDateForRule = rule.lastGeneratedDate;

    for (const dateStr of dates) {
      const occurrenceKey = buildRecurrenceOccurrenceKey(rule.id, dateStr);
      if (existingKeys.has(occurrenceKey)) {
        if (!latestDateForRule || dateStr > latestDateForRule) {
          latestDateForRule = dateStr;
        }
        continue;
      }

      let noteId = noteCache.get(dateStr);
      if (!noteId) {
        const ensured = await ensureDailyNoteForDate(
          userId,
          dateStr,
          rule.timezone || timezone
        );
        if (!ensured.persistenceReady || !ensured.note) continue;
        noteId = ensured.note.id;
        noteCache.set(dateStr, noteId);
      }

      const { data: taskRow, error: taskErr } = await supabase
        .from("tasks")
        .insert({
          user_id: userId,
          title: rule.title,
          description: rule.description || null,
          priority: rule.priority,
          status: "pending",
          scheduled_date: dateStr,
          original_scheduled_date: dateStr,
        })
        .select("id")
        .single();

      if (taskErr || !taskRow) continue;
      const taskId = taskRow.id as string;

      const { data: actRow, error: actErr } = await supabase
        .from("daily_activities")
        .insert({
          user_id: userId,
          daily_note_id: noteId,
          task_id: taskId,
          recurrence_rule_id: rule.id,
          occurrence_key: occurrenceKey,
          title: rule.title,
          notes: rule.description || null,
          activity_kind: "planned",
          section_key: "todays_plan",
          scheduled_date: dateStr,
          priority: rule.priority,
          status: "pending",
          is_focus: false,
        })
        .select("id")
        .single();

      if (actErr || !actRow) {
        // Concurrent request may have inserted the same occurrence_key (23505).
        // Clean up the orphan task row and treat as idempotent no-op.
        await supabase
          .from("tasks")
          .delete()
          .eq("id", taskId)
          .eq("user_id", userId);
        existingKeys.add(occurrenceKey);
        continue;
      }

      existingKeys.add(occurrenceKey);
      generatedCount += 1;

      if (!latestDateForRule || dateStr > latestDateForRule) {
        latestDateForRule = dateStr;
      }

      await supabase.from("task_history").insert({
        user_id: userId,
        task_id: taskId,
        daily_activity_id: actRow.id as string,
        event_type: "created",
        to_date: dateStr,
        new_status: "pending",
        new_priority: rule.priority,
        reason: "Generated from recurring rule",
      });
    }

    if (
      latestDateForRule &&
      latestDateForRule !== rule.lastGeneratedDate
    ) {
      const nextDate = getNextOccurrenceDate(
        rule,
        addCalendarDays(latestDateForRule, 1)
      );
      await supabase
        .from("recurrence_rules")
        .update({
          last_generated_date: latestDateForRule,
          next_generation_at: nextDate ? `${nextDate}T00:00:00Z` : null,
        })
        .eq("id", rule.id)
        .eq("user_id", userId);
    }
  }

  return { generatedCount };
}
