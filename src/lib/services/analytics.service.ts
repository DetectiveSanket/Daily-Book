import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { resolveAnalyticsDateRange } from "@/lib/utils/analytics-date";
import { computeAnalyticsDashboard } from "@/lib/utils/analytics-metrics";
import { addDaysToIsoDate } from "@/lib/utils/date";
import type {
  AnalyticsDashboardPayload,
  AnalyticsDatePreset,
  AnalyticsMilestoneLearningLink,
  AnalyticsMilestoneTaskLink,
  AnalyticsSourceDataset,
} from "@/types/analytics";

function createEmptyDataset(): AnalyticsSourceDataset {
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
    yearGoals: [],
    yearPillars: [],
    inboxItems: [],
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("does not exist"))
  );
}

export async function getAnalyticsDashboardSeed(
  userId: string,
  todayDate: string,
  timezone: string,
  options?: {
    preset?: AnalyticsDatePreset | string;
    from?: string;
    to?: string;
  }
): Promise<AnalyticsDashboardPayload> {
  const range = resolveAnalyticsDateRange(
    options?.preset,
    todayDate,
    options?.from,
    options?.to
  );

  if (!isSupabaseConfigured()) {
    return computeAnalyticsDashboard(
      createEmptyDataset(),
      range,
      todayDate,
      timezone,
      false
    );
  }

  const supabase = await createClient();

  // Pad by 1 day on prevFrom and +2 days on range.to for UTC timestamp queries so timezone offsets never clip boundary events
  const paddedStartIso = `${addDaysToIsoDate(range.prevFrom, -1)}T00:00:00.000Z`;
  const paddedEndIso = `${addDaysToIsoDate(range.to, 2)}T00:00:00.000Z`;
  const targetYear = Number.parseInt(range.to.slice(0, 4), 10);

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
    yearGoalsRes,
    yearPillarsRes,
    inboxRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, postponement_count, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("task_history")
      .select("id, task_id, event_type, from_date, to_date, reason, created_at")
      .eq("user_id", userId)
      .gte("created_at", paddedStartIso)
      .lte("created_at", paddedEndIso),

    supabase
      .from("daily_notes")
      .select("id, local_date, mood, day_rating, lifecycle_status, reviewed_at")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("daily_activities")
      .select(
        "id, task_id, carried_from_activity_id, title, activity_kind, scheduled_date, priority, status, is_focus, completed_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .gte("scheduled_date", range.prevFrom)
      .lte("scheduled_date", range.to),

    supabase
      .from("domains")
      .select("id, name")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("categories")
      .select("id, domain_id, parent_category_id, name")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("learning_items")
      .select(
        "id, domain_id, category_id, title, priority, status, start_date, target_date, completed_at, created_at, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("learning_journal_entries")
      .select("id, learning_item_id, entry_date, title, created_at")
      .eq("user_id", userId)
      .is("archived_at", null),

    supabase
      .from("learning_references")
      .select("id, learning_item_id, reference_type, created_at")
      .eq("user_id", userId)
      .gte("created_at", paddedStartIso)
      .lte("created_at", paddedEndIso),

    supabase
      .from("milestones")
      .select(
        "id, title, priority, status, start_date, target_date, completed_at, domain_id, category_id, created_at"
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
      .from("year_goals")
      .select(
        "id, year, title, tier, pillar, quarter, current_value, target_value, unit, momentum"
      )
      .eq("user_id", userId)
      .eq("year", targetYear),

    supabase
      .from("year_pillar_scores")
      .select("pillar, current_score, target_score, year_blueprints!inner(year)")
      .eq("user_id", userId)
      .eq("year_blueprints.year", targetYear),

    supabase
      .from("inbox_items")
      .select(
        "id, title, suggested_type, status, converted_record_type, processed_at, created_at"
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
      coreErrors[0]?.message ?? "Failed to query analytics records from Supabase"
    );
  }

  const milestoneTaskLinks: AnalyticsMilestoneTaskLink[] = (
    milestoneTasksRes.data ?? []
  ).map((row) => {
    const joined = Array.isArray(row.tasks) ? row.tasks[0] : row.tasks;
    return {
      milestoneId: row.milestone_id,
      taskId: row.task_id,
      taskStatus:
        (joined as { status?: string } | null)?.status ?? "pending",
      taskArchivedAt:
        (joined as { archived_at?: string | null } | null)?.archived_at ?? null,
    };
  });

  const milestoneLearningLinks: AnalyticsMilestoneLearningLink[] = (
    milestoneLearningRes.data ?? []
  ).map((row) => {
    const joined = Array.isArray(row.learning_items)
      ? row.learning_items[0]
      : row.learning_items;
    return {
      milestoneId: row.milestone_id,
      learningItemId: row.learning_item_id,
      learningStatus:
        (joined as { status?: string } | null)?.status ?? "pending",
      learningArchivedAt:
        (joined as { archived_at?: string | null } | null)?.archived_at ?? null,
    };
  });

  const dataset: AnalyticsSourceDataset = {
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
      mood: n.mood,
      dayRating: n.day_rating,
      lifecycleStatus: n.lifecycle_status,
      reviewedAt: n.reviewed_at,
    })),
    dailyActivities: (dailyActivitiesRes.data ?? []).map((a) => ({
      id: a.id,
      taskId: a.task_id,
      carriedFromActivityId: a.carried_from_activity_id,
      title: a.title,
      activityKind: a.activity_kind,
      scheduledDate: a.scheduled_date,
      priority: a.priority,
      status: a.status,
      isFocus: Boolean(a.is_focus),
      completedAt: a.completed_at,
    })),
    domains: (domainsRes.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
    })),
    categories: (categoriesRes.data ?? []).map((c) => ({
      id: c.id,
      domainId: c.domain_id,
      parentCategoryId: c.parent_category_id,
      name: c.name,
    })),
    learningItems: (learningItemsRes.data ?? []).map((i) => ({
      id: i.id,
      domainId: i.domain_id,
      categoryId: i.category_id,
      title: i.title,
      priority: i.priority,
      status: i.status,
      startDate: i.start_date,
      targetDate: i.target_date,
      completedAt: i.completed_at,
      createdAt: i.created_at,
      updatedAt: i.updated_at,
    })),
    learningJournalEntries: (learningJournalRes.data ?? []).map((j) => ({
      id: j.id,
      learningItemId: j.learning_item_id,
      entryDate: j.entry_date,
      title: j.title,
      createdAt: j.created_at,
    })),
    learningReferences: (learningRefsRes.data ?? []).map((r) => ({
      id: r.id,
      learningItemId: r.learning_item_id,
      referenceType: r.reference_type,
      createdAt: r.created_at,
    })),
    milestones: (milestonesRes.data ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      priority: m.priority,
      status: m.status,
      startDate: m.start_date,
      targetDate: m.target_date,
      completedAt: m.completed_at,
      domainId: m.domain_id,
      categoryId: m.category_id,
      createdAt: m.created_at,
    })),
    milestoneTaskLinks,
    milestoneLearningLinks,
    yearGoals: (yearGoalsRes.error ? [] : yearGoalsRes.data ?? []).map((g) => ({
      id: g.id,
      year: g.year,
      title: g.title,
      tier: g.tier,
      pillar: g.pillar,
      quarter: g.quarter,
      currentValue: g.current_value,
      targetValue: g.target_value,
      unit: g.unit,
      momentum: g.momentum,
    })),
    yearPillars: (yearPillarsRes.error ? [] : yearPillarsRes.data ?? []).map(
      (p) => ({
        pillar: p.pillar,
        currentScore: p.current_score,
        targetScore: p.target_score,
      })
    ),
    inboxItems: (inboxRes.error ? [] : inboxRes.data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      suggestedType: item.suggested_type,
      status: item.status,
      convertedRecordType: item.converted_record_type,
      processedAt: item.processed_at,
      createdAt: item.created_at,
    })),
  };

  return computeAnalyticsDashboard(dataset, range, todayDate, timezone, true);
}
