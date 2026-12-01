import type { ActivityPriority, ActivityStatus } from "@/types/end-note";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningPriority,
  LearningStatus,
} from "@/types/learning";

export type MilestonePriority = "low" | "medium" | "high";

export type MilestoneStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "on_hold"
  | "cancelled";

export interface MilestoneRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  priority: MilestonePriority;
  status: MilestoneStatus;
  domainId: string | null;
  categoryId: string | null;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  progressNote: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneTaskOption {
  id: string;
  title: string;
  description: string;
  category: string | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  source: string;
  originalScheduledDate: string;
  currentScheduledDate: string;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneLinkedTask extends MilestoneTaskOption {
  linkId: string;
  milestoneId: string;
  linkedAt: string;
}

export interface MilestoneLinkedLearningItem {
  linkId: string;
  milestoneId: string;
  learningItemId: string;
  linkedAt: string;
  id: string;
  title: string;
  description: string;
  domainId: string | null;
  categoryId: string | null;
  priority: LearningPriority;
  status: LearningStatus;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneProgressSummary {
  totalObjectives: number;
  completedObjectives: number;
  pendingObjectives: number;
  inProgressObjectives: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  totalLearningItems: number;
  completedLearningItems: number;
  pendingLearningItems: number;
  completionPercentage: number;
  daysRemaining: number | null;
  isOverdue: boolean;
  isDueSoon: boolean;
}

export interface MilestoneProgressEvent {
  id: string;
  milestoneId: string;
  milestoneTitle: string;
  type:
    | "milestone_created"
    | "milestone_completed"
    | "task_linked"
    | "task_completed"
    | "learning_linked"
    | "learning_completed";
  title: string;
  summary: string;
  activityDate: string;
  timestamp: string;
}

export interface MilestoneDashboardStats {
  totalActive: number;
  notStartedCount: number;
  inProgressCount: number;
  completedCount: number;
  onHoldCount: number;
  archivedCount: number;
  overdueCount: number;
  upcomingDeadlinesCount: number;
  overallCompletionPercentage: number;
  totalObjectives: number;
  completedObjectives: number;
  pendingObjectives: number;
}

export interface MilestoneWorkspaceSeed {
  todayDate: string;
  timezone: string;
  milestones: MilestoneRecord[];
  archivedMilestones: MilestoneRecord[];
  linkedTasks: MilestoneLinkedTask[];
  linkedLearningItems: MilestoneLinkedLearningItem[];
  availableTasks: MilestoneTaskOption[];
  availableLearningItems: LearningItemRecord[];
  domains: DomainRecord[];
  categories: CategoryRecord[];
}
