import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
} from "@/types/end-note";

export const TASK_HUB_TABS = [
  "completed",
  "not_started",
  "pending",
  "in_progress",
  "on_hold",
  "blocked",
  "postponed",
  "cancelled",
] as const;

export type TaskHubTab = (typeof TASK_HUB_TABS)[number];

export const TASK_HUB_TAB_LABELS: Record<TaskHubTab, string> = {
  completed: "Completed",
  not_started: "Not Started",
  pending: "Pending",
  in_progress: "In Progress",
  on_hold: "On Hold",
  blocked: "Pending Response",
  postponed: "Postponed",
  cancelled: "Cancelled",
};

export type UnifiedItemKind = "task" | "learning_topic";

export interface UnifiedTaskRecord {
  /** Primary daily_activity ID, learning_item ID, or canonical task ID */
  id: string;
  itemKind: UnifiedItemKind;
  activityId: string | null;
  taskId: string | null;
  learningItemId: string | null;
  dailyNoteId: string | null;
  recurrenceRuleId: string | null;
  title: string;
  notes: string;
  category: string | null;
  source: string;
  activityKind: ActivityKind;
  priority: ActivityPriority;
  status: ActivityStatus;
  isFocus: boolean;
  /** Current scheduled/target calendar date YYYY-MM-DD */
  scheduledDate: string;
  /** Original scheduled/created calendar date YYYY-MM-DD */
  originalScheduledDate: string;
  postponementCount: number;
  /** Earliest creation timestamp */
  createdAt: string;
  /** Exact completion timestamp when status === 'completed' */
  completedAt: string | null;
  updatedAt: string;
}

export interface TasksHubCounts {
  total: number;
  completed: number;
  not_started: number;
  pending: number;
  in_progress: number;
  on_hold: number;
  blocked: number;
  postponed: number;
  cancelled: number;
}

export interface TaskDomainOption {
  id: string;
  name: string;
}

export interface TasksHubSeed {
  todayDate: string;
  timezone: string;
  persistenceReady: boolean;
  persistenceError?: string;
  items: UnifiedTaskRecord[];
  domains: TaskDomainOption[];
}
