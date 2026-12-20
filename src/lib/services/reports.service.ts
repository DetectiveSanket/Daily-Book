import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { addDaysToIsoDate } from "@/lib/utils/date";
import { resolveReportPeriod } from "@/lib/utils/reports-date";
import { computeReportsPayload } from "@/lib/utils/reports-metrics";
import type { CustomNoteSection } from "@/types/end-note";
import type {
  ReportsPayload,
  ReportsSourceDataset,
  ReportType,
} from "@/types/reports";

function createEmptyDataset(): ReportsSourceDataset {
  return {
    tasks: [],
    taskHistory: [],
    dailyNotes: [],
    dailyActivities: [],
    domains: [],
    categories: [],
    learningItems: [],
    learningJournalEntries: [],
    learningReferences: [],
    milestones: [],
    milestoneTaskLinks: [],
    milestoneLearningLinks: [],
    yearBlueprint: null,
    yearGoals: [],
    inboxItems: [],
  };
}

function isMissingTableError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("does not exist"))
  );
}

export async function getReportsPayload(
  userId: string,
  todayDate: string,
  timezone: string,
  options?: {
    type?: ReportType | string;
    date?: string;
  }
): Promise<ReportsPayload> {
  const period = resolveReportPeriod(options?.type, options?.date, todayDate);

  if (!isSupabaseConfigured()) {
    return computeReportsPayload(
      createEmptyDataset(),
      period,
      todayDate,
      timezone,
      false
    );
  }

  const supabase = await createClient();
  const paddedStartIso = `${addDaysToIsoDate(period.from, -1)}T00:00:00.000Z`;
  const paddedEndIso = `${addDaysToIsoDate(period.to, 2)}T00:00:00.000Z`;
  const nextDate = addDaysToIsoDate(period.to, 1);
  const targetYear = Number.parseInt(period.from.slice(0, 4), 10);

  const [
    tasksRes,
    taskHistoryRes,
    dailyNotesRes,
    dailyActivitiesRes,
    domainsRes,
    categoriesRes,
    learningItemsRes,
    learningJournalRes,
    learningRefsRes,
    milestonesRes,
    milestoneTasksRes,
    milestoneLearningRes,
    yearBlueprintRes,
    yearGoalsRes,
    inboxRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, postponement_count, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .or(
        `status.neq.completed,current_scheduled_date.gte.${period.from},completed_at.gte.${paddedStartIso},updated_at.gte.${paddedStartIso}`
      ),

    supabase
      .from("task_history")
      .select("id, task_id, event_type, from_date, to_date, reason, created_at")
      .eq("user_id", userId)
      .gte("created_at", paddedStartIso)
      .lte("created_at", paddedEndIso)
      .order("created_at", { ascending: false }),

    supabase
      .from("daily_notes")
      .select(
        "id, local_date, title, slogan, mood, day_rating, lifecycle_status, overall_summary, accomplishments_note, pending_note, went_well_note, challenges_note, learning_note, unplanned_note, tomorrow_note, custom_sections"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .gte("local_date", period.from)
      .lte("local_date", nextDate),

    supabase
      .from("daily_activities")
      .select(
        "id, task_id, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, completed_at, sort_order"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .gte("scheduled_date", period.from)
      .lte("scheduled_date", nextDate)
      .order("sort_order", { ascending: true }),

    supabase
      .from("domains")
      .select("id, name")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("categories")
      .select("id, domain_id, name")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("learning_items")
      .select(
        "id, domain_id, category_id, title, priority, status, start_date, target_date, completed_at, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("learning_journal_entries")
      .select(
        "id, learning_item_id, entry_date, title, what_learned, key_concepts, difficulties, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .gte("entry_date", period.from)
      .lte("entry_date", period.to),

    supabase
      .from("learning_references")
      .select("id, learning_item_id, title, reference_type, url, created_at")
      .eq("user_id", userId)
      .is("archived_at", null)
      .gte("created_at", paddedStartIso)
      .lte("created_at", paddedEndIso),

    supabase
      .from("milestones")
      .select(
        "id, title, priority, status, start_date, target_date, completed_at, progress_note, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("milestone_tasks")
      .select("milestone_id, task_id, tasks(status, archived_at)")
      .eq("user_id", userId),

    supabase
      .from("milestone_learning_items")
      .select(
        "milestone_id, learning_item_id, learning_items(status, archived_at)"
      )
      .eq("user_id", userId),

    supabase
      .from("year_blueprints")
      .select("year, word_of_year, north_star_mantra")
      .eq("user_id", userId)
      .eq("year", targetYear)
      .maybeSingle(),

    supabase
      .from("year_goals")
      .select(
        "id, year, title, tier, pillar, quarter, current_value, target_value, unit, momentum, pinned_to_today"
      )
      .eq("user_id", userId)
      .eq("year", targetYear),

    supabase
      .from("inbox_items")
      .select(
        "id, title, suggested_type, status, converted_record_type, priority, processed_at, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .or(
        `status.eq.new,created_at.gte.${paddedStartIso},processed_at.gte.${paddedStartIso}`
      ),
  ]);

  const coreErrors = [
    tasksRes.error,
    dailyNotesRes.error,
    dailyActivitiesRes.error,
    learningItemsRes.error,
    milestonesRes.error,
  ].filter((err) => err && !isMissingTableError(err));

  if (coreErrors.length > 0) {
    throw new Error(
      coreErrors[0]?.message ?? "Failed to query report records from Supabase"
    );
  }

  const dataset: ReportsSourceDataset = {
    tasks: (tasksRes.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.status,
      source: t.source,
      originalScheduledDate: t.original_scheduled_date,
      currentScheduledDate: t.current_scheduled_date,
      completedAt: t.completed_at,
      postponementCount: t.postponement_count ?? 0,
      createdAt: t.created_at,
    })),
    taskHistory: (taskHistoryRes.data ?? []).map((h) => ({
      id: h.id,
      taskId: h.task_id,
      eventType: h.event_type,
      fromDate: h.from_date,
      toDate: h.to_date,
      reason: h.reason,
      createdAt: h.created_at,
    })),
    dailyNotes: (dailyNotesRes.data ?? []).map((n) => ({
      id: n.id,
      localDate: n.local_date,
      title: n.title ?? "",
      slogan: n.slogan ?? "",
      mood: n.mood ?? null,
      dayRating: n.day_rating ?? null,
      lifecycleStatus: n.lifecycle_status ?? "draft",
      overallSummary: n.overall_summary ?? "",
      accomplishmentsNote: n.accomplishments_note ?? "",
      pendingNote: n.pending_note ?? "",
      wentWellNote: n.went_well_note ?? "",
      challengesNote: n.challenges_note ?? "",
      learningNote: n.learning_note ?? "",
      unplannedNote: n.unplanned_note ?? "",
      tomorrowNote: n.tomorrow_note ?? "",
      customSections: Array.isArray(n.custom_sections)
        ? (n.custom_sections as CustomNoteSection[])
        : [],
    })),
    dailyActivities: (dailyActivitiesRes.data ?? []).map((a) => ({
      id: a.id,
      taskId: a.task_id ?? null,
      carriedFromActivityId: a.carried_from_activity_id ?? null,
      title: a.title,
      notes: a.notes ?? "",
      activityKind: a.activity_kind ?? "planned",
      sectionKey: a.section_key ?? "todays_plan",
      scheduledDate: a.scheduled_date,
      priority: a.priority ?? "medium",
      status: a.status ?? "pending",
      isFocus: Boolean(a.is_focus),
      completedAt: a.completed_at ?? null,
    })),
    domains: (domainsRes.data ?? []).map((d) => ({ id: d.id, name: d.name })),
    categories: (categoriesRes.data ?? []).map((c) => ({
      id: c.id,
      domainId: c.domain_id,
      name: c.name,
    })),
    learningItems: (learningItemsRes.data ?? []).map((l) => ({
      id: l.id,
      domainId: l.domain_id ?? null,
      categoryId: l.category_id ?? null,
      title: l.title,
      priority: l.priority ?? "medium",
      status: l.status ?? "pending",
      startDate: l.start_date ?? null,
      targetDate: l.target_date ?? null,
      completedAt: l.completed_at ?? null,
      createdAt: l.created_at,
    })),
    learningJournalEntries: (learningJournalRes.data ?? []).map((j) => ({
      id: j.id,
      learningItemId: j.learning_item_id,
      entryDate: j.entry_date,
      title: j.title ?? "",
      whatLearned: j.what_learned ?? "",
      keyConcepts: j.key_concepts ?? "",
      difficulties: j.difficulties ?? "",
      createdAt: j.created_at,
    })),
    learningReferences: (learningRefsRes.data ?? []).map((r) => ({
      id: r.id,
      learningItemId: r.learning_item_id,
      title: r.title,
      referenceType: r.reference_type ?? "other",
      url: r.url ?? "",
      createdAt: r.created_at,
    })),
    milestones: (milestonesRes.data ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      priority: m.priority ?? "medium",
      status: m.status ?? "not_started",
      startDate: m.start_date ?? null,
      targetDate: m.target_date ?? null,
      completedAt: m.completed_at ?? null,
      progressNote: m.progress_note ?? "",
      createdAt: m.created_at,
    })),
    milestoneTaskLinks: (milestoneTasksRes.data ?? []).map((row) => {
      const joined = Array.isArray(row.tasks) ? row.tasks[0] : row.tasks;
      return {
        milestoneId: row.milestone_id,
        taskId: row.task_id,
        taskStatus:
          (joined as { status?: string } | null)?.status ?? "pending",
        taskArchivedAt:
          (joined as { archived_at?: string | null } | null)?.archived_at ??
          null,
      };
    }),
    milestoneLearningLinks: (milestoneLearningRes.data ?? []).map((row) => {
      const joined = Array.isArray(row.learning_items)
        ? row.learning_items[0]
        : row.learning_items;
      return {
        milestoneId: row.milestone_id,
        learningItemId: row.learning_item_id,
        learningStatus:
          (joined as { status?: string } | null)?.status ?? "pending",
        learningArchivedAt:
          (joined as { archived_at?: string | null } | null)?.archived_at ??
          null,
      };
    }),
    yearBlueprint: yearBlueprintRes.data
      ? {
          year: yearBlueprintRes.data.year,
          wordOfYear: yearBlueprintRes.data.word_of_year ?? "",
          northStarMantra: yearBlueprintRes.data.north_star_mantra ?? "",
        }
      : null,
    yearGoals: (yearGoalsRes.data ?? []).map((g) => {
      const currentValue = Number(g.current_value ?? 0);
      const targetValue = Number(g.target_value ?? 0);
      const progressPercent =
        targetValue > 0
          ? Math.min(100, Math.round((currentValue / targetValue) * 100))
          : 0;
      return {
        id: g.id,
        title: g.title,
        tier: g.tier,
        pillar: g.pillar,
        quarter: g.quarter,
        currentValue,
        targetValue,
        unit: g.unit ?? "",
        progressPercent,
        momentum: g.momentum,
        pinnedToToday: Boolean(g.pinned_to_today),
      };
    }),
    inboxItems: (inboxRes.data ?? []).map((i) => ({
      id: i.id,
      title: i.title,
      suggestedType: i.suggested_type ?? "note",
      status: i.status ?? "new",
      convertedRecordType: i.converted_record_type ?? null,
      priority: i.priority ?? null,
      processedAt: i.processed_at ?? null,
      createdAt: i.created_at,
    })),
  };

  return computeReportsPayload(dataset, period, todayDate, timezone, true);
}
