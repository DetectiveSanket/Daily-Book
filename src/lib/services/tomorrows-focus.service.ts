import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";
import type {
  ExistingTaskCandidate,
  HomeTomorrowsFocusSummary,
  TomorrowsFocusSeed,
} from "@/types/tomorrows-focus";

function mapActivityRow(row: Record<string, unknown>): DailyActivityRecord {
  const joinedTask = row.tasks as
    | {
        original_scheduled_date?: string | null;
        postponement_count?: number | null;
      }
    | Array<{
        original_scheduled_date?: string | null;
        postponement_count?: number | null;
      }>
    | null
    | undefined;

  const taskMeta = Array.isArray(joinedTask) ? joinedTask[0] : joinedTask;

  return {
    id: row.id as string,
    dailyNoteId: row.daily_note_id as string,
    taskId: (row.task_id as string | null) ?? null,
    recurrenceRuleId: (row.recurrence_rule_id as string | null) ?? null,
    occurrenceKey: (row.occurrence_key as string | null) ?? null,
    carriedFromActivityId:
      (row.carried_from_activity_id as string | null) ?? null,
    title: row.title as string,
    notes: (row.notes as string | null) ?? "",
    activityKind: (row.activity_kind as ActivityKind) ?? "planned",
    sectionKey: (row.section_key as string) ?? "todays_plan",
    scheduledDate: row.scheduled_date as string,
    priority: (row.priority as ActivityPriority) ?? "medium",
    status: (row.status as ActivityStatus) ?? "pending",
    isFocus: Boolean(row.is_focus),
    sortOrder: Number(row.sort_order ?? 0),
    completedAt: (row.completed_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    originalScheduledDate: taskMeta?.original_scheduled_date ?? null,
    postponementCount: Number(taskMeta?.postponement_count ?? 0),
  };
}

export async function getTomorrowsFocusSeed(params: {
  userId: string;
  selectedDate: string;
  todayDate: string;
  defaultTomorrowDate: string;
  timezone: string;
}): Promise<TomorrowsFocusSeed> {
  const { userId, selectedDate, todayDate, defaultTomorrowDate, timezone } =
    params;

  if (!isSupabaseConfigured()) {
    return {
      todayDate,
      defaultTomorrowDate,
      selectedDate,
      timezone,
      dailyNoteId: null,
      intentionNote: "",
      topPriorities: [],
      additionalTasks: [],
      existingTasksPool: [],
      todayPendingActivities: [],
      carriedTaskIdsOnSelectedDate: [],
      persistenceReady: false,
    };
  }

  const supabase = await createClient();

  const [targetNoteRes, targetActsRes, tasksPoolRes, todayActsRes] =
    await Promise.all([
      supabase
        .from("daily_notes")
        .select("id, overall_summary, tomorrow_note")
        .eq("user_id", userId)
        .eq("local_date", selectedDate)
        .is("archived_at", null)
        .maybeSingle(),
      supabase
        .from("daily_activities")
        .select(
          "id, daily_note_id, task_id, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at, tasks (original_scheduled_date, postponement_count)"
        )
        .eq("user_id", userId)
        .eq("scheduled_date", selectedDate)
        .is("archived_at", null)
        .in("status", ["not_started", "pending", "in_progress", "blocked"])
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("tasks")
        .select(
          "id, title, description, priority, status, current_scheduled_date, original_scheduled_date, postponement_count"
        )
        .eq("user_id", userId)
        .in("status", [
          "not_started",
          "pending",
          "in_progress",
          "on_hold",
          "blocked",
          "postponed",
        ])
        .is("archived_at", null)
        .order("current_scheduled_date", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("daily_activities")
        .select(
          "id, daily_note_id, task_id, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at, tasks (original_scheduled_date, postponement_count)"
        )
        .eq("user_id", userId)
        .eq("scheduled_date", todayDate)
        .in("status", ["not_started", "pending", "in_progress", "blocked"])
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

  if (targetActsRes.error) {
    return {
      todayDate,
      defaultTomorrowDate,
      selectedDate,
      timezone,
      dailyNoteId: null,
      intentionNote: "",
      topPriorities: [],
      additionalTasks: [],
      existingTasksPool: [],
      todayPendingActivities: [],
      carriedTaskIdsOnSelectedDate: [],
      persistenceReady: false,
    };
  }

  const allTargetActivities = (
    (targetActsRes.data ?? []) as Array<Record<string, unknown>>
  ).map(mapActivityRow);

  const topPriorities = allTargetActivities.filter((a) => a.isFocus);
  const additionalTasks = allTargetActivities.filter((a) => !a.isFocus);

  const scheduledTaskIds = new Set(
    allTargetActivities.map((a) => a.taskId).filter((id): id is string => Boolean(id))
  );

  const existingTasksPool: ExistingTaskCandidate[] = (
    (tasksPoolRes.data ?? []) as Array<Record<string, unknown>>
  )
    .filter((t) => !scheduledTaskIds.has(t.id as string))
    .map((t) => ({
      id: t.id as string,
      title: t.title as string,
      description: (t.description as string | null) ?? "",
      priority: (t.priority as ActivityPriority) ?? "medium",
      status: (t.status as ActivityStatus) ?? "pending",
      currentScheduledDate: t.current_scheduled_date as string,
      originalScheduledDate: t.original_scheduled_date as string,
      postponementCount: Number(t.postponement_count ?? 0),
    }));

  const todayPendingActivities = (
    (todayActsRes.data ?? []) as Array<Record<string, unknown>>
  ).map(mapActivityRow);

  return {
    todayDate,
    defaultTomorrowDate,
    selectedDate,
    timezone,
    dailyNoteId: (targetNoteRes.data?.id as string | null) ?? null,
    intentionNote: (targetNoteRes.data?.overall_summary as string | null) ?? "",
    topPriorities,
    additionalTasks,
    existingTasksPool,
    todayPendingActivities,
    carriedTaskIdsOnSelectedDate: Array.from(scheduledTaskIds),
    persistenceReady: true,
  };
}

export async function getHomeTomorrowsFocusSummary(
  userId: string,
  tomorrowDate: string
): Promise<HomeTomorrowsFocusSummary> {
  if (!isSupabaseConfigured()) {
    return {
      tomorrowDate,
      topPriorities: [],
      totalPlannedCount: 0,
      intentionNote: "",
    };
  }

  const supabase = await createClient();

  const [noteRes, actsRes] = await Promise.all([
    supabase
      .from("daily_notes")
      .select("overall_summary")
      .eq("user_id", userId)
      .eq("local_date", tomorrowDate)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("daily_activities")
      .select("id, title, priority, status, is_focus, sort_order, created_at")
      .eq("user_id", userId)
      .eq("scheduled_date", tomorrowDate)
      .is("archived_at", null)
      .in("status", ["pending", "in_progress", "blocked"])
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (actsRes.error) {
    return {
      tomorrowDate,
      topPriorities: [],
      totalPlannedCount: 0,
      intentionNote: "",
    };
  }

  const rows = (actsRes.data ?? []) as Array<{
    id: string;
    title: string;
    priority: ActivityPriority;
    status: ActivityStatus;
    is_focus: boolean;
  }>;

  const topPriorities = rows
    .filter((r) => r.is_focus)
    .slice(0, 3)
    .map((r) => ({
      id: r.id,
      title: r.title,
      priority: r.priority ?? "medium",
      status: r.status ?? "pending",
    }));

  return {
    tomorrowDate,
    topPriorities,
    totalPlannedCount: rows.length,
    intentionNote: (noteRes.data?.overall_summary as string | null) ?? "",
  };
}
