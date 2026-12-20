import type {
  DailyNoteLifecycleStatus,
  DailyNoteMood,
} from "@/types/end-note";
import type { InboxSummarySeed } from "@/types/inbox";
import type { HomeTomorrowsFocusSummary } from "@/types/tomorrows-focus";

export type DashboardTaskStatus =
  | "not_started"
  | "pending"
  | "in_progress"
  | "on_hold"
  | "blocked"
  | "completed"
  | "postponed"
  | "cancelled";

export type DashboardTaskPriority = "low" | "medium" | "high";

export interface DashboardTask {
  id: string;
  title: string;
  description?: string;
  category: string;
  priority: DashboardTaskPriority;
  status: DashboardTaskStatus;
  scheduledDate: string; // YYYY-MM-DD (local calendar date)
  createdAt: string;
  completedAt?: string;
}

export interface DashboardCategory {
  id: string;
  name: string;
  accent: "teal" | "amber" | "emerald" | "sky" | "slate";
}

export interface DailyNotePreview {
  id?: string;
  date: string; // YYYY-MM-DD
  title?: string;
  summary: string;
  activityCount: number;
  completedCount?: number;
  pendingCount?: number;
  unplannedCount?: number;
  mood?: DailyNoteMood | null;
  dayRating?: number | null;
  lifecycleStatus?: DailyNoteLifecycleStatus;
}

export interface WeeklyActivityPoint {
  day: string;
  date: string;
  completed: number;
  pending: number;
}

export interface DashboardMetrics {
  todayTotal: number;
  todayCompleted: number;
  todayCompletionRate: number;
  allTimeTotal: number;
  allTimeCompleted: number;
  allTimeCompletionRate: number;
  activeDays: number;
  streakDays: number;
}

export interface HomeDashboardSeed {
  initialDate: string; // YYYY-MM-DD
  persistenceReady?: boolean;
  tasks: DashboardTask[];
  categories: DashboardCategory[];
  dailyNotes: DailyNotePreview[];
  quickTips: string[];
  inboxSummary?: InboxSummarySeed;
  tomorrowsFocus?: HomeTomorrowsFocusSummary;
  domains?: Array<{ id: string; name: string }>;
}

export interface HomeDashboardRepository {
  getHomeDashboardSeed(
    userId: string,
    localDate: string
  ): Promise<HomeDashboardSeed>;
}
