import type { ToolVaultItemRecord } from "@/types/tool-vault";

export type LearningPriority = "low" | "medium" | "high";

export type LearningStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "on_hold";

export type LearningReferenceType =
  | "article"
  | "documentation"
  | "video"
  | "book"
  | "course"
  | "other";

export interface DomainRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  userId: string;
  domainId: string;
  parentCategoryId: string | null;
  name: string;
  description: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningItemRecord {
  id: string;
  userId: string;
  domainId: string | null;
  categoryId: string | null;
  title: string;
  description: string;
  personalNotes: string;
  priority: LearningPriority;
  status: LearningStatus;
  isRecommended: boolean;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LearningJournalEntryRecord {
  id: string;
  userId: string;
  learningItemId: string;
  entryDate: string;
  title: string;
  content: string;
  whatLearned: string;
  whatUnderstood: string;
  difficulties: string;
  keyConcepts: string;
  practicalExperiments: string;
  questions: string;
  nextSteps: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningReferenceRecord {
  id: string;
  userId: string;
  learningItemId: string;
  title: string;
  url: string;
  referenceType: LearningReferenceType;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningActivityEvent {
  id: string;
  type: "journal_entry" | "item_completed" | "item_started" | "item_created" | "reference_added";
  learningItemId: string;
  learningItemTitle: string;
  domainName: string | null;
  categoryPath: string | null;
  summary: string;
  activityDate: string;
  timestamp: string;
}

export interface DomainProgressStat {
  domainId: string | null;
  domainName: string;
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  onHold: number;
  completionRate: number;
}

export interface LearningDashboardStats {
  totalItems: number;
  inProgressCount: number;
  completedCount: number;
  plannedCount: number;
  onHoldCount: number;
  recommendedCount: number;
  journalEntryCount: number;
  referenceCount: number;
  completionRate: number;
}

export interface LearningStreakStats {
  currentStreak: number;
  longestStreak: number;
  activeDaysLast30: number;
  lastActivityDate: string | null;
}

export interface LearningTrendPoint {
  date: string;
  label: string;
  all: number;
  in_progress: number;
  completed: number;
  pending: number;
}

export interface LearningWorkspaceSeed {
  todayDate: string;
  timezone: string;
  domains: DomainRecord[];
  categories: CategoryRecord[];
  items: LearningItemRecord[];
  journalEntries: LearningJournalEntryRecord[];
  references: LearningReferenceRecord[];
  stats: LearningDashboardStats;
  domainProgress: DomainProgressStat[];
  streak: LearningStreakStats;
  recentActivity: LearningActivityEvent[];
  toolVaultItems: ToolVaultItemRecord[];
  toolVaultStorageMode: "table" | "metadata_fallback" | "demo";
}
