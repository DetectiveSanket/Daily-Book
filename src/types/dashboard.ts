export type DashboardTaskStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "postponed";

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
  date: string; // YYYY-MM-DD
  title?: string;
  summary: string;
  activityCount: number;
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
  tasks: DashboardTask[];
  categories: DashboardCategory[];
  dailyNotes: DailyNotePreview[];
  quickTips: string[];
}

export interface HomeDashboardRepository {
  getHomeDashboardSeed(
    userId: string,
    localDate: string
  ): Promise<HomeDashboardSeed>;
}
