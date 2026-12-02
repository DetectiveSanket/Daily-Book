import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  CustomNoteSection,
  DailyNoteLifecycleStatus,
  DailyNoteMood,
} from "@/types/end-note";
import type {
  GoalMomentum,
  GoalTier,
  LifePillar,
  YearQuarter,
} from "@/types/aim-of-year";
import type {
  InboxConvertedRecordType,
  InboxItemPriority,
  InboxItemStatus,
  InboxItemType,
} from "@/types/inbox";
import type {
  LearningPriority,
  LearningReferenceType,
  LearningStatus,
} from "@/types/learning";
import type { MilestonePriority, MilestoneStatus } from "@/types/milestones";

export type ReportType = "daily" | "weekly" | "monthly";

export interface ReportPeriodInfo {
  type: ReportType;
  anchorDate: string; // YYYY-MM-DD
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
  shortLabel: string;
  fileSlug: string;
  prevAnchorDate: string;
  nextAnchorDate: string;
  canGoNext: boolean;
  isCurrentPeriod: boolean;
  totalDays: number;
  elapsedDays: number;
}

export interface ReportTaskItem {
  id: string;
  taskId: string | null;
  title: string;
  status: ActivityStatus;
  priority: ActivityPriority;
  activityKind: ActivityKind;
  isFocus: boolean;
  scheduledDate: string;
  originalScheduledDate: string | null;
  completedDate: string | null;
  postponementCount: number;
  notes: string;
}

export interface ReportPostponedItem {
  id: string;
  taskId: string | null;
  title: string;
  priority: ActivityPriority;
  scheduledDate: string;
  originalScheduledDate: string | null;
  postponementCount: number;
  currentStatus: ActivityStatus;
  latestReason: string | null;
  movedToDate: string | null;
}

export interface ReportDailyNoteSummary {
  id: string;
  localDate: string;
  title: string;
  slogan: string;
  mood: DailyNoteMood | null;
  dayRating: number | null;
  lifecycleStatus: DailyNoteLifecycleStatus;
  overallSummary: string;
  accomplishmentsNote: string;
  pendingNote: string;
  wentWellNote: string;
  challengesNote: string;
  learningNote: string;
  unplannedNote: string;
  tomorrowNote: string;
  customSections: CustomNoteSection[];
}

export interface ReportLearningItem {
  id: string;
  title: string;
  status: LearningStatus;
  priority: LearningPriority;
  domainName: string | null;
  categoryName: string | null;
  startDate: string | null;
  targetDate: string | null;
  completedDate: string | null;
}

export interface ReportJournalEntry {
  id: string;
  learningItemId: string;
  learningItemTitle: string;
  domainName: string | null;
  entryDate: string;
  title: string;
  whatLearned: string;
  keyConcepts: string;
  difficulties: string;
}

export interface ReportReferenceItem {
  id: string;
  learningItemId: string;
  learningItemTitle: string;
  title: string;
  referenceType: LearningReferenceType;
  url: string;
  createdDate: string;
}

export interface ReportMilestoneItem {
  id: string;
  title: string;
  status: MilestoneStatus;
  priority: MilestonePriority;
  targetDate: string | null;
  completedDate: string | null;
  progressNote: string;
  totalTasks: number;
  completedTasks: number;
  totalLearning: number;
  completedLearning: number;
  completionPercentage: number;
  isOverdue: boolean;
}

export interface ReportYearGoalItem {
  id: string;
  title: string;
  tier: GoalTier;
  pillar: LifePillar;
  quarter: YearQuarter;
  currentValue: number;
  targetValue: number;
  unit: string;
  progressPercent: number;
  momentum: GoalMomentum;
  pinnedToToday: boolean;
}

export interface ReportInboxItem {
  id: string;
  title: string;
  suggestedType: InboxItemType;
  status: InboxItemStatus;
  convertedRecordType: InboxConvertedRecordType | null;
  priority: InboxItemPriority | null;
  createdDate: string;
  processedDate: string | null;
}

export interface ReportTomorrowsTask {
  id: string;
  title: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  isFocus: boolean;
  scheduledDate: string;
  notes: string;
}

export interface ReportDomainBreakdownItem {
  domainName: string;
  totalItems: number;
  completedItems: number;
  inProgressItems: number;
  journalCount: number;
  referenceCount: number;
}

export interface ReportDailyTrendPoint {
  date: string;
  label: string;
  shortLabel: string;
  planned: number;
  completed: number;
  pending: number;
  postponed: number;
  unplanned: number;
  dayRating: number | null;
  mood: DailyNoteMood | null;
  learningCount: number;
  hasActivity: boolean;
}

export interface ReportWeeklyTrendPoint {
  weekLabel: string;
  from: string;
  to: string;
  planned: number;
  completed: number;
  completionRate: number;
  activeDays: number;
  learningCount: number;
}

export interface ReportMoodDistributionItem {
  mood: DailyNoteMood;
  label: string;
  count: number;
}

export interface ReportNoteHighlightItem {
  localDate: string;
  dayRating: number | null;
  mood: DailyNoteMood | null;
  highlights: string[];
  challenges: string[];
  learningNotes: string[];
}

export interface ReportOverviewStats {
  totalTasks: number;
  plannedTasks: number;
  unplannedTasks: number;
  completedTasks: number;
  pendingTasks: number;
  postponedTasks: number;
  focusTasksTotal: number;
  focusTasksCompleted: number;
  completionRate: number;
  activeDays: number;
  consistencyRate: number;
  reviewedNotesCount: number;
  averageDayRating: number | null;
  learningCompletedCount: number;
  learningActiveCount: number;
  journalEntriesCount: number;
  referencesAddedCount: number;
  milestonesCompletedCount: number;
  milestonesActiveCount: number;
  inboxCapturedCount: number;
  inboxProcessedCount: number;
  inboxUnprocessedTotal: number;
}

export interface ReportsSourceDataset {
  tasks: Array<{
    id: string;
    title: string;
    category: string | null;
    priority: ActivityPriority;
    status: ActivityStatus;
    source: string;
    originalScheduledDate: string;
    currentScheduledDate: string;
    completedAt: string | null;
    postponementCount: number;
    createdAt: string;
  }>;
  taskHistory: Array<{
    id: string;
    taskId: string;
    eventType: string;
    fromDate: string | null;
    toDate: string | null;
    reason: string | null;
    createdAt: string;
  }>;
  dailyNotes: ReportDailyNoteSummary[];
  dailyActivities: Array<{
    id: string;
    taskId: string | null;
    carriedFromActivityId: string | null;
    title: string;
    notes: string;
    activityKind: ActivityKind;
    sectionKey: string;
    scheduledDate: string;
    priority: ActivityPriority;
    status: ActivityStatus;
    isFocus: boolean;
    completedAt: string | null;
  }>;
  domains: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; domainId: string; name: string }>;
  learningItems: Array<{
    id: string;
    domainId: string | null;
    categoryId: string | null;
    title: string;
    priority: LearningPriority;
    status: LearningStatus;
    startDate: string | null;
    targetDate: string | null;
    completedAt: string | null;
    createdAt: string;
  }>;
  learningJournalEntries: Array<{
    id: string;
    learningItemId: string;
    entryDate: string;
    title: string;
    whatLearned: string;
    keyConcepts: string;
    difficulties: string;
    createdAt: string;
  }>;
  learningReferences: Array<{
    id: string;
    learningItemId: string;
    title: string;
    referenceType: LearningReferenceType;
    url: string;
    createdAt: string;
  }>;
  milestones: Array<{
    id: string;
    title: string;
    priority: MilestonePriority;
    status: MilestoneStatus;
    startDate: string | null;
    targetDate: string | null;
    completedAt: string | null;
    progressNote: string;
    createdAt: string;
  }>;
  milestoneTaskLinks: Array<{
    milestoneId: string;
    taskId: string;
    taskStatus: string;
    taskArchivedAt: string | null;
  }>;
  milestoneLearningLinks: Array<{
    milestoneId: string;
    learningItemId: string;
    learningStatus: string;
    learningArchivedAt: string | null;
  }>;
  yearBlueprint: {
    year: number;
    wordOfYear: string;
    northStarMantra: string;
  } | null;
  yearGoals: ReportYearGoalItem[];
  inboxItems: Array<{
    id: string;
    title: string;
    suggestedType: InboxItemType;
    status: InboxItemStatus;
    convertedRecordType: InboxConvertedRecordType | null;
    priority: InboxItemPriority | null;
    processedAt: string | null;
    createdAt: string;
  }>;
}

export interface ReportsPayload {
  persistenceReady: boolean;
  timezone: string;
  todayDate: string;
  generatedAt: string;
  period: ReportPeriodInfo;
  overview: ReportOverviewStats;
  hasAnyData: boolean;
  dailyNote: ReportDailyNoteSummary | null;
  plannedActivities: ReportTaskItem[];
  completedActivities: ReportTaskItem[];
  unplannedActivities: ReportTaskItem[];
  pendingActivities: ReportTaskItem[];
  postponedActivities: ReportPostponedItem[];
  dailyTrend: ReportDailyTrendPoint[];
  weeklyTrend: ReportWeeklyTrendPoint[];
  moodDistribution: ReportMoodDistributionItem[];
  noteHighlights: ReportNoteHighlightItem[];
  achievements: string[];
  areasForImprovement: string[];
  learning: {
    completedItems: ReportLearningItem[];
    activeItems: ReportLearningItem[];
    journalEntries: ReportJournalEntry[];
    referencesAdded: ReportReferenceItem[];
    domainBreakdown: ReportDomainBreakdownItem[];
  };
  milestones: {
    completedInPeriod: ReportMilestoneItem[];
    activeMilestones: ReportMilestoneItem[];
  };
  inbox: {
    capturedInPeriod: ReportInboxItem[];
    processedInPeriod: ReportInboxItem[];
    unprocessedBacklogCount: number;
  };
  yearContext: {
    year: number;
    wordOfYear: string;
    northStarMantra: string;
    pinnedGoals: ReportYearGoalItem[];
    goals: ReportYearGoalItem[];
  };
  upcoming: {
    nextDate: string;
    intentionNote: string;
    tomorrowsFocus: ReportTomorrowsTask[];
    tomorrowsOtherTasks: ReportTomorrowsTask[];
  };
}
