import { format, subDays } from "date-fns";
import type {
  DashboardCategory,
  DailyNotePreview,
  DashboardTask,
  HomeDashboardRepository,
  HomeDashboardSeed,
} from "@/types/dashboard";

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
      activityCount: 2,
    },
    {
      date: d1,
      title: "Productive planning session",
      summary:
        "Mapped out the core entities and tested server-side session handling.",
      activityCount: 3,
    },
    {
      date: d2,
      summary: "Quiet learning day with solid morning routine.",
      activityCount: 2,
    },
  ];
}

class MockHomeDashboardRepository implements HomeDashboardRepository {
  async getHomeDashboardSeed(
    _userId: string,
    localDate: string
  ): Promise<HomeDashboardSeed> {
    return {
      initialDate: localDate,
      tasks: buildMockTasks(localDate),
      categories: DEFAULT_CATEGORIES,
      dailyNotes: buildMockDailyNotes(localDate),
      quickTips: QUICK_TIPS,
    };
  }
}

export const homeDashboardService: HomeDashboardRepository =
  new MockHomeDashboardRepository();
