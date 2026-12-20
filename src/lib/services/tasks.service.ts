import { format, subDays } from "date-fns";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/auth.service";
import { generateRecurringOccurrencesForUser } from "@/lib/services/recurrence.service";
import { createClient } from "@/lib/supabase/server";
import {
  buildUnifiedTasksList,
  parseTaskStatusOverrides,
  type RawCanonicalTaskRow,
  type RawDailyActivityRow,
  type RawLearningTopicRow,
} from "@/lib/utils/tasks-hub";
import type { TasksHubSeed, UnifiedTaskRecord } from "@/types/tasks";

const PAGE_SIZE = 1000;

function buildMockUnifiedTasks(todayStr: string): UnifiedTaskRecord[] {
  const today = new Date(`${todayStr}T00:00:00`);
  const d1 = format(subDays(today, 1), "yyyy-MM-dd");
  const d2 = format(subDays(today, 2), "yyyy-MM-dd");

  return [
    {
      id: "mock-1",
      itemKind: "task",
      activityId: "mock-1",
      taskId: "mock-t-1",
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "Finalize Q4 architecture review notes",
      notes: "Summarize key system boundaries and open risks.",
      category: "Deep Work",
      source: "end_note",
      activityKind: "planned",
      priority: "high",
      status: "completed",
      isFocus: true,
      scheduledDate: todayStr,
      originalScheduledDate: d1,
      postponementCount: 1,
      createdAt: `${d1}T08:30:00Z`,
      completedAt: `${todayStr}T10:15:00Z`,
      updatedAt: `${todayStr}T10:15:00Z`,
    },
    {
      id: "mock-2",
      itemKind: "task",
      activityId: "mock-2",
      taskId: "mock-t-2",
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "Read PostgreSQL RLS policy patterns",
      notes: "Review ownership policies and index recommendations.",
      category: "Learning",
      source: "end_note",
      activityKind: "planned",
      priority: "medium",
      status: "in_progress",
      isFocus: false,
      scheduledDate: todayStr,
      originalScheduledDate: todayStr,
      postponementCount: 0,
      createdAt: `${todayStr}T09:00:00Z`,
      completedAt: null,
      updatedAt: `${todayStr}T09:30:00Z`,
    },
    {
      id: "mock-3",
      itemKind: "task",
      activityId: "mock-3",
      taskId: "mock-t-3",
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "30-minute evening walk & mobility",
      notes: "",
      category: "Health & Routine",
      source: "end_note",
      activityKind: "planned",
      priority: "medium",
      status: "pending",
      isFocus: false,
      scheduledDate: todayStr,
      originalScheduledDate: todayStr,
      postponementCount: 0,
      createdAt: `${todayStr}T09:15:00Z`,
      completedAt: null,
      updatedAt: `${todayStr}T09:15:00Z`,
    },
    {
      id: "learning-mock-1",
      itemKind: "learning_topic",
      activityId: null,
      taskId: null,
      learningItemId: "mock-li-1",
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "Explore Vector Databases & pgvector",
      notes: "Understand HNSW vs IVFFlat indexing in Supabase.",
      category: "AI & Data",
      source: "learning",
      activityKind: "planned",
      priority: "high",
      status: "not_started",
      isFocus: false,
      scheduledDate: todayStr,
      originalScheduledDate: d1,
      postponementCount: 0,
      createdAt: `${d1}T15:00:00Z`,
      completedAt: null,
      updatedAt: `${d1}T15:00:00Z`,
    },
    {
      id: "mock-5",
      itemKind: "task",
      activityId: "mock-5",
      taskId: "mock-t-5",
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "Migrate legacy analytics scripts",
      notes: "Paused until Q1 reporting schema freezes.",
      category: "General",
      source: "end_note",
      activityKind: "planned",
      priority: "low",
      status: "on_hold",
      isFocus: false,
      scheduledDate: todayStr,
      originalScheduledDate: d2,
      postponementCount: 0,
      createdAt: `${d2}T10:00:00Z`,
      completedAt: null,
      updatedAt: `${d2}T10:00:00Z`,
    },
    {
      id: "mock-4",
      itemKind: "task",
      activityId: "mock-4",
      taskId: "mock-t-4",
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: "Confirm vendor API credentials from platform team",
      notes: "Waiting on DevOps response with sandbox keys.",
      category: "General",
      source: "end_note",
      activityKind: "planned",
      priority: "high",
      status: "blocked",
      isFocus: false,
      scheduledDate: todayStr,
      originalScheduledDate: d2,
      postponementCount: 0,
      createdAt: `${d2}T11:00:00Z`,
      completedAt: null,
      updatedAt: `${todayStr}T08:00:00Z`,
    },
  ];
}

async function fetchAllCanonicalTasks(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<{ rows: RawCanonicalTaskRow[]; error: string | null }> {
  const allTasks: RawCanonicalTaskRow[] = [];
  let taskFrom = 0;
  while (true) {
    const { data, error } = await supabase
      .from("tasks")
      .select(
        "id, title, description, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, postponement_count, created_at, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .range(taskFrom, taskFrom + PAGE_SIZE - 1);

    if (error) {
      return { rows: [], error: error.message };
    }

    const batch = (data ?? []) as RawCanonicalTaskRow[];
    allTasks.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    taskFrom += PAGE_SIZE;
  }
  return { rows: allTasks, error: null };
}

async function fetchAllDailyActivities(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<{ rows: RawDailyActivityRow[]; error: string | null }> {
  const allActivities: RawDailyActivityRow[] = [];
  let actFrom = 0;
  while (true) {
    const { data, error } = await supabase
      .from("daily_activities")
      .select(
        "id, daily_note_id, task_id, recurrence_rule_id, title, notes, activity_kind, scheduled_date, priority, status, is_focus, completed_at, created_at, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("scheduled_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(actFrom, actFrom + PAGE_SIZE - 1);

    if (error) {
      return { rows: [], error: error.message };
    }

    const batch = (data ?? []) as RawDailyActivityRow[];
    allActivities.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    actFrom += PAGE_SIZE;
  }
  return { rows: allActivities, error: null };
}

export async function getTasksHubSeed(
  userId: string,
  todayDate: string,
  timezone: string
): Promise<TasksHubSeed> {
  if (!isSupabaseConfigured()) {
    return {
      todayDate,
      timezone,
      persistenceReady: false,
      persistenceError: "Supabase environment variables are not configured.",
      items: buildMockUnifiedTasks(todayDate),
      domains: [],
    };
  }

  await generateRecurringOccurrencesForUser({
    userId,
    todayDate,
    targetDate: todayDate,
    timezone,
  });

  const supabase = await createClient();

  // Execute tasks, daily_activities, scoped learning_items (excluding heavy
  // `personal_notes`), and domains concurrently instead of 3 serial waterfalls.
  const [tasksRes, activitiesRes, learningRes, domainsRes, currentUser] =
    await Promise.all([
      fetchAllCanonicalTasks(supabase, userId),
      fetchAllDailyActivities(supabase, userId),
      supabase
        .from("learning_items")
        .select(
          "id, domain_id, title, description, priority, status, start_date, target_date, completed_at, created_at, updated_at"
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("domains")
        .select("id, name")
        .eq("user_id", userId)
        .is("archived_at", null),
      getCurrentUser(),
    ]);

  if (tasksRes.error || activitiesRes.error) {
    return {
      todayDate,
      timezone,
      persistenceReady: false,
      persistenceError: tasksRes.error ?? activitiesRes.error ?? undefined,
      items: [],
      domains: [],
    };
  }

  const learningItems = learningRes.error
    ? []
    : ((learningRes.data ?? []) as RawLearningTopicRow[]);
  const domains = domainsRes.error
    ? []
    : ((domainsRes.data ?? []) as Array<{ id: string; name: string }>);
  const statusOverrides = parseTaskStatusOverrides(
    currentUser?.user_metadata?.task_status_overrides
  );

  const items = buildUnifiedTasksList({
    tasks: tasksRes.rows,
    activities: activitiesRes.rows,
    learningItems,
    domains,
    statusOverrides,
  });

  return {
    todayDate,
    timezone,
    persistenceReady: true,
    items,
    domains,
  };
}
