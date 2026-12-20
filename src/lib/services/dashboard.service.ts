import { format, subDays } from "date-fns";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/auth.service";
import { getHomeInboxSummary } from "@/lib/services/inbox.service";
import { getHomeTomorrowsFocusSummary } from "@/lib/services/tomorrows-focus.service";
import { createClient } from "@/lib/supabase/server";
import { addDaysToIsoDate } from "@/lib/utils/date";
import {
  parseTaskStatusOverrides,
  resolveOverriddenStatus,
} from "@/lib/utils/tasks-hub";
import type {
  DashboardCategory,
  DailyNotePreview,
  DashboardTask,
  DashboardTaskPriority,
  DashboardTaskStatus,
  HomeDashboardRepository,
  HomeDashboardSeed,
} from "@/types/dashboard";
import type {
  DailyNoteLifecycleStatus,
  DailyNoteMood,
} from "@/types/end-note";

const DEFAULT_CATEGORIES: DashboardCategory[] = [
  { id: "cat-focus", name: "Deep Work", accent: "teal" },
  { id: "cat-learning", name: "Learning", accent: "amber" },
  { id: "cat-health", name: "Health & Routine", accent: "emerald" },
  { id: "cat-admin", name: "General", accent: "slate" },
];

const QUICK_TIPS: string[] = [
  "Click the status circle on any task card to mark it completed.",
  "Use END Note to separate your morning plan from your end-of-day diary.",
  "Postpone unfinished work intentionally without losing its original date.",
  "Capture stray ideas in Inbox first and organize them when you have time.",
];

function buildMockTasks(todayStr: string): DashboardTask[] {
  const today = new Date(`${todayStr}T00:00:00`);
  const d1 = format(subDays(today, 1), "yyyy-MM-dd");
  const d2 = format(subDays(today, 2), "yyyy-MM-dd");
  const d3 = format(subDays(today, 3), "yyyy-MM-dd");
  const d4 = format(subDays(today, 4), "yyyy-MM-dd");
  const d8 = format(subDays(today, 8), "yyyy-MM-dd");
  const d10 = format(subDays(today, 10), "yyyy-MM-dd");

  return [
    {
      id: "task-1",
      title: "Finalize Q4 architecture review notes",
      description: "Summarize key system boundaries and open risks.",
      category: "Deep Work",
      priority: "high",
      status: "completed",
      scheduledDate: todayStr,
      createdAt: `${todayStr}T08:30:00Z`,
      completedAt: `${todayStr}T10:15:00Z`,
    },
    {
      id: "task-2",
      title: "Read PostgreSQL RLS policy patterns",
      description: "Review ownership policies and index recommendations.",
      category: "Learning",
      priority: "medium",
      status: "in_progress",
      scheduledDate: todayStr,
      createdAt: `${todayStr}T09:00:00Z`,
    },
    {
      id: "task-3",
      title: "30-minute evening walk & mobility",
      category: "Health & Routine",
      priority: "medium",
      status: "pending",
      scheduledDate: todayStr,
      createdAt: `${todayStr}T09:15:00Z`,
    },
    {
      id: "task-4",
      title: "Clear weekly inbox items",
      category: "General",
      priority: "low",
      status: "pending",
      scheduledDate: todayStr,
      createdAt: `${todayStr}T09:30:00Z`,
    },
    {
      id: "task-5",
      title: "Draft Personal Growth OS data model",
      category: "Deep Work",
      priority: "high",
      status: "completed",
      scheduledDate: d1,
      createdAt: `${d1}T08:00:00Z`,
      completedAt: `${d1}T11:30:00Z`,
    },
    {
      id: "task-6",
      title: "Practice Next.js App Router server actions",
      category: "Learning",
      priority: "medium",
      status: "completed",
      scheduledDate: d1,
      createdAt: `${d1}T14:00:00Z`,
      completedAt: `${d1}T16:00:00Z`,
    },
    {
      id: "task-7",
      title: "Plan weekly focus milestones",
      category: "General",
      priority: "medium",
      status: "postponed",
      scheduledDate: d1,
      createdAt: `${d1}T17:00:00Z`,
    },
    {
      id: "task-8",
      title: "Review TypeScript strict mode patterns",
      category: "Learning",
      priority: "medium",
      status: "completed",
      scheduledDate: d2,
      createdAt: `${d2}T10:00:00Z`,
      completedAt: `${d2}T12:00:00Z`,
    },
    {
      id: "task-9",
      title: "Morning hydration and 20m stretch",
      category: "Health & Routine",
      priority: "low",
      status: "completed",
      scheduledDate: d2,
      createdAt: `${d2}T07:00:00Z`,
      completedAt: `${d2}T07:30:00Z`,
    },
    {
      id: "task-10",
      title: "Refactor authentication validation schemas",
      category: "Deep Work",
      priority: "high",
      status: "completed",
      scheduledDate: d3,
      createdAt: `${d3}T09:00:00Z`,
      completedAt: `${d3}T13:00:00Z`,
    },
    {
      id: "task-11",
      title: "Document Supabase migration workflow",
      category: "Deep Work",
      priority: "medium",
      status: "completed",
      scheduledDate: d4,
      createdAt: `${d4}T11:00:00Z`,
      completedAt: `${d4}T15:00:00Z`,
    },
    {
      id: "task-12",
      title: "Weekly reflection & backlog grooming",
      category: "General",
      priority: "medium",
      status: "completed",
      scheduledDate: d8,
      createdAt: `${d8}T16:00:00Z`,
      completedAt: `${d8}T17:10:00Z`,
    },
    {
      id: "task-13",
      title: "Explore Tailwind v4 CSS theme variables",
      category: "Learning",
      priority: "low",
      status: "completed",
      scheduledDate: d10,
      createdAt: `${d10}T10:00:00Z`,
      completedAt: `${d10}T11:45:00Z`,
    },
  ];
}

function buildMockDailyNotes(todayStr: string): DailyNotePreview[] {
  const today = new Date(`${todayStr}T00:00:00`);
  const d1 = format(subDays(today, 1), "yyyy-MM-dd");
  const d2 = format(subDays(today, 2), "yyyy-MM-dd");

  return [
    {
      date: todayStr,
      title: "Steady focus & architecture",
      summary:
        "Finished the architecture review early; keeping the afternoon open for PostgreSQL RLS study.",
      activityCount: 4,
      completedCount: 1,
      pendingCount: 3,
      unplannedCount: 0,
      mood: "focused",
      dayRating: 4,
      lifecycleStatus: "in_progress",
    },
    {
      date: d1,
      title: "Productive planning session",
      summary:
        "Mapped out the core entities and tested server-side session handling.",
      activityCount: 3,
      completedCount: 2,
      pendingCount: 0,
      unplannedCount: 1,
      mood: "energized",
      dayRating: 5,
      lifecycleStatus: "reviewed",
    },
    {
      date: d2,
      summary: "Quiet learning day with solid morning routine.",
      activityCount: 2,
      completedCount: 2,
      pendingCount: 0,
      unplannedCount: 0,
      mood: "calm",
      dayRating: 4,
      lifecycleStatus: "reviewed",
    },
  ];
}

function normalizeStatus(status: string): DashboardTaskStatus {
  if (
    status === "not_started" ||
    status === "completed" ||
    status === "in_progress" ||
    status === "on_hold" ||
    status === "blocked" ||
    status === "postponed" ||
    status === "cancelled"
  ) {
    return status;
  }
  return "pending";
}

class SupabaseHomeDashboardRepository implements HomeDashboardRepository {
  async getHomeDashboardSeed(
    userId: string,
    localDate: string
  ): Promise<HomeDashboardSeed> {
    if (!isSupabaseConfigured()) {
      return {
        initialDate: localDate,
        persistenceReady: false,
        tasks: buildMockTasks(localDate),
        categories: DEFAULT_CATEGORIES,
        dailyNotes: buildMockDailyNotes(localDate),
        quickTips: QUICK_TIPS,
      };
    }

    const supabase = await createClient();

    const tomorrowDate = addDaysToIsoDate(localDate, 1);

    const [
      activitiesRes,
      notesRes,
      inboxSummary,
      tomorrowsFocus,
      currentUser,
      domainsRes,
    ] = await Promise.all([
      supabase
        .from("daily_activities")
        .select(
          "id, daily_note_id, title, notes, activity_kind, scheduled_date, priority, status, is_focus, completed_at, created_at"
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .neq("status", "cancelled")
        .order("scheduled_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("daily_notes")
        .select(
          "id, local_date, title, overall_summary, learning_note, mood, day_rating, lifecycle_status"
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("local_date", { ascending: false })
        .limit(90),
      getHomeInboxSummary(userId),
      getHomeTomorrowsFocusSummary(userId, tomorrowDate),
      getCurrentUser(),
      supabase
        .from("domains")
        .select("id, name")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (activitiesRes.error || notesRes.error) {
      return {
        initialDate: localDate,
        persistenceReady: false,
        tasks: buildMockTasks(localDate),
        categories: DEFAULT_CATEGORIES,
        dailyNotes: buildMockDailyNotes(localDate),
        quickTips: QUICK_TIPS,
      };
    }

    const rawActivities = (activitiesRes.data ?? []) as Array<{
      id: string;
      daily_note_id: string;
      title: string;
      notes: string | null;
      activity_kind: "planned" | "unplanned";
      scheduled_date: string;
      priority: DashboardTaskPriority;
      status: string;
      is_focus: boolean;
      completed_at: string | null;
      created_at: string;
    }>;

    const statusOverrides = parseTaskStatusOverrides(
      currentUser?.user_metadata?.task_status_overrides
    );

    const tasks: DashboardTask[] = rawActivities.map((act) => ({
      id: act.id,
      title: act.title,
      description: act.notes ?? undefined,
      category:
        act.activity_kind === "unplanned"
          ? "General"
          : act.is_focus
            ? "Deep Work"
            : "General",
      priority: act.priority ?? "medium",
      status: resolveOverriddenStatus(
        normalizeStatus(act.status),
        statusOverrides,
        act.id
      ),
      scheduledDate: act.scheduled_date,
      createdAt: act.created_at,
      completedAt: act.completed_at ?? undefined,
    }));

    const countsByNote = new Map<
      string,
      { total: number; completed: number; pending: number; unplanned: number }
    >();

    for (const act of rawActivities) {
      const curr = countsByNote.get(act.daily_note_id) ?? {
        total: 0,
        completed: 0,
        pending: 0,
        unplanned: 0,
      };
      curr.total += 1;
      if (act.status === "completed") curr.completed += 1;
      if (act.status === "pending" || act.status === "in_progress")
        curr.pending += 1;
      if (act.activity_kind === "unplanned") curr.unplanned += 1;
      countsByNote.set(act.daily_note_id, curr);
    }

    const dailyNotes: DailyNotePreview[] = (
      (notesRes.data ?? []) as Array<{
        id: string;
        local_date: string;
        title: string | null;
        overall_summary: string | null;
        learning_note: string | null;
        mood: DailyNoteMood | null;
        day_rating: number | null;
        lifecycle_status: DailyNoteLifecycleStatus;
      }>
    ).map((n) => {
      const c = countsByNote.get(n.id) ?? {
        total: 0,
        completed: 0,
        pending: 0,
        unplanned: 0,
      };
      return {
        id: n.id,
        date: n.local_date,
        title: n.title ?? undefined,
        summary: n.overall_summary ?? n.learning_note ?? "",
        activityCount: c.total,
        completedCount: c.completed,
        pendingCount: c.pending,
        unplannedCount: c.unplanned,
        mood: n.mood,
        dayRating: n.day_rating,
        lifecycleStatus: n.lifecycle_status,
      };
    });

    const domains = ((domainsRes.data ?? []) as Array<{ id: string; name: string }>).map(
      (d) => ({ id: d.id, name: d.name })
    );

    return {
      initialDate: localDate,
      persistenceReady: true,
      tasks,
      categories: DEFAULT_CATEGORIES,
      dailyNotes,
      quickTips: QUICK_TIPS,
      inboxSummary,
      tomorrowsFocus,
      domains,
    };
  }
}

export const homeDashboardService: HomeDashboardRepository =
  new SupabaseHomeDashboardRepository();
