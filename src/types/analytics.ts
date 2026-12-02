export type AnalyticsDatePreset =
  | "today"
  | "7d"
  | "30d"
  | "90d"
  | "year"
  | "custom";

export interface AnalyticsDateRange {
  preset: AnalyticsDatePreset;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  prevFrom: string; // YYYY-MM-DD
  prevTo: string; // YYYY-MM-DD
  totalDays: number;
  label: string;
}

export interface AnalyticsKpiDelta {
  current: number;
  previous: number;
  delta: number;
  deltaPercent: number | null;
}

// ---------- Raw Source Records (normalized from Supabase) ----------

export interface AnalyticsTaskRecord {
  id: string;
  title: string;
  category: string | null;
  priority: "low" | "medium" | "high";
  status:
    | "pending"
    | "in_progress"
    | "completed"
    | "postponed"
    | "blocked"
    | "cancelled";
  source: "manual" | "inbox" | "recurring" | "milestone" | "end_note";
  originalScheduledDate: string;
  currentScheduledDate: string;
  completedAt: string | null;
  postponementCount: number;
  createdAt: string;
}

export interface AnalyticsTaskHistoryRecord {
  id: string;
  taskId: string;
  eventType:
    | "created"
    | "status_changed"
    | "priority_changed"
    | "rescheduled"
    | "carried_forward"
    | "postponed"
    | "completed"
    | "reopened"
    | "archived";
  fromDate: string | null;
  toDate: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AnalyticsDailyNoteRecord {
  id: string;
  localDate: string;
  mood:
    | "energized"
    | "focused"
    | "calm"
    | "neutral"
    | "tired"
    | "stressed"
    | "low"
    | null;
  dayRating: number | null;
  lifecycleStatus: "draft" | "in_progress" | "reviewed";
  reviewedAt: string | null;
}

export interface AnalyticsDailyActivityRecord {
  id: string;
  taskId: string | null;
  carriedFromActivityId: string | null;
  title: string;
  activityKind: "planned" | "unplanned";
  scheduledDate: string;
  priority: "low" | "medium" | "high";
  status:
    | "pending"
    | "in_progress"
    | "completed"
    | "postponed"
    | "blocked"
    | "cancelled";
  isFocus: boolean;
  completedAt: string | null;
}

export interface AnalyticsDomainRecord {
  id: string;
  name: string;
}

export interface AnalyticsCategoryRecord {
  id: string;
  domainId: string;
  parentCategoryId: string | null;
  name: string;
}

export interface AnalyticsLearningItemRecord {
  id: string;
  domainId: string | null;
  categoryId: string | null;
  title: string;
  priority: "low" | "medium" | "high";
  status: "pending" | "in_progress" | "completed" | "on_hold";
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsLearningJournalRecord {
  id: string;
  learningItemId: string;
  entryDate: string;
  title: string | null;
  createdAt: string;
}

export interface AnalyticsLearningReferenceRecord {
  id: string;
  learningItemId: string;
  referenceType:
    | "article"
    | "documentation"
    | "video"
    | "book"
    | "course"
    | "other";
  createdAt: string;
}

export interface AnalyticsMilestoneRecord {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  status: "not_started" | "in_progress" | "completed" | "on_hold" | "cancelled";
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  domainId: string | null;
  categoryId: string | null;
  createdAt: string;
}

export interface AnalyticsMilestoneTaskLink {
  milestoneId: string;
  taskId: string;
  taskStatus: string;
  taskArchivedAt: string | null;
}

export interface AnalyticsMilestoneLearningLink {
  milestoneId: string;
  learningItemId: string;
  learningStatus: string;
  learningArchivedAt: string | null;
}

export interface AnalyticsYearGoalRecord {
  id: string;
  year: number;
  title: string;
  tier: "moonshot" | "target" | "agenda";
  pillar: string;
  quarter: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  momentum: string;
}

export interface AnalyticsYearPillarRecord {
  pillar: string;
  currentScore: number;
  targetScore: number;
}

export interface AnalyticsInboxItemRecord {
  id: string;
  title: string;
  suggestedType: string;
  status: "new" | "processed" | "archived";
  convertedRecordType: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface AnalyticsSourceDataset {
  tasks: AnalyticsTaskRecord[];
  taskHistory: AnalyticsTaskHistoryRecord[];
  dailyNotes: AnalyticsDailyNoteRecord[];
  dailyActivities: AnalyticsDailyActivityRecord[];
  domains: AnalyticsDomainRecord[];
  categories: AnalyticsCategoryRecord[];
  learningItems: AnalyticsLearningItemRecord[];
  learningJournalEntries: AnalyticsLearningJournalRecord[];
  learningReferences: AnalyticsLearningReferenceRecord[];
  milestones: AnalyticsMilestoneRecord[];
  milestoneTaskLinks: AnalyticsMilestoneTaskLink[];
  milestoneLearningLinks: AnalyticsMilestoneLearningLink[];
  yearGoals: AnalyticsYearGoalRecord[];
  yearPillars: AnalyticsYearPillarRecord[];
  inboxItems: AnalyticsInboxItemRecord[];
}

// ---------- Computed Analytics Sections ----------

export interface DailyCompletionTrendPoint {
  date: string;
  label: string;
  completed: number;
  pending: number;
  total: number;
  completionRate: number;
}

export interface WeeklyCompletionTrendPoint {
  weekStart: string;
  label: string;
  completed: number;
  pending: number;
  total: number;
  completionRate: number;
}

export interface PlannedVsActualPoint {
  date: string;
  label: string;
  planned: number;
  plannedCompleted: number;
  unplannedCompleted: number;
}

export interface WeekdayProductivityPoint {
  day: string;
  completed: number;
  total: number;
  completionRate: number;
}

export interface TimePeriodProductivityPoint {
  period: "Morning" | "Afternoon" | "Evening" | "Night";
  hoursLabel: string;
  completed: number;
  sharePercent: number;
}

export interface StatusBreakdownItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
}

export interface CategoryProductivityItem {
  category: string;
  total: number;
  completed: number;
  pending: number;
  completionRate: number;
}

export interface PostponedTaskSummary {
  id: string;
  title: string;
  category: string | null;
  priority: "low" | "medium" | "high";
  status: string;
  postponementCount: number;
  eventsInRange: number;
  originalScheduledDate: string;
  currentScheduledDate: string;
}

export interface TaskInspectItem {
  id: string;
  title: string;
  category: string | null;
  priority: string;
  status: string;
  scheduledDate: string;
  completedAt: string | null;
  postponementCount: number;
}

export interface ProductivityAnalytics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  postponedStatusTasks: number;
  blockedTasks: number;
  cancelledTasks: number;
  completionRate: number;
  completionComparison: AnalyticsKpiDelta;
  completionRateDelta: number;
  statusBreakdown: StatusBreakdownItem[];
  priorityBreakdown: Array<{
    priority: "high" | "medium" | "low";
    label: string;
    total: number;
    completed: number;
    pending: number;
    completionRate: number;
  }>;
  categoryBreakdown: CategoryProductivityItem[];
  dailyTrend: DailyCompletionTrendPoint[];
  weeklyTrend: WeeklyCompletionTrendPoint[];
  plannedVsActual: {
    uniquePlannedTasks: number;
    uniquePlannedCompleted: number;
    plannedCompletionRate: number;
    totalUnplannedCompleted: number;
    focusPlanned: number;
    focusCompleted: number;
    focusCompletionRate: number;
    dailySeries: PlannedVsActualPoint[];
  };
  byWeekday: WeekdayProductivityPoint[];
  byTimePeriod: TimePeriodProductivityPoint[];
  timedCompletionsCount: number;
  postponement: {
    eventsInRange: number;
    carryForwardEventsInRange: number;
    tasksWithPostponements: number;
    avgPostponementsPerPostponedTask: number;
    topPostponedTasks: PostponedTaskSummary[];
  };
  inboxFlow: {
    capturedInRange: number;
    processedInRange: number;
    openUnprocessedTotal: number;
    conversionRate: number;
    byConvertedType: Array<{ type: string; label: string; count: number }>;
  };
  inspectTasks: TaskInspectItem[];
}

export interface DailyActivityHeatmapPoint {
  date: string;
  label: string;
  score: number;
  level: 0 | 1 | 2 | 3 | 4;
  completedTasks: number;
  completedActivities: number;
  journalEntries: number;
  endNoteStatus: "reviewed" | "in_progress" | "draft" | "none";
  dayRating: number | null;
}

export interface WeeklyConsistencyPoint {
  weekStart: string;
  label: string;
  activeDays: number;
  totalDaysInBucket: number;
  consistencyPercent: number;
  completedCount: number;
  reviewedNotes: number;
}

export interface ConsistencyAnalytics {
  activeDaysInRange: number;
  totalDaysInRange: number;
  consistencyRate: number;
  consistencyComparison: AnalyticsKpiDelta;
  currentStreak: number;
  longestStreakInRange: number;
  longestStreakAllTime: number;
  endNotes: {
    reviewedCount: number;
    draftOrInProgressCount: number;
    missingDaysCount: number;
    completionRate: number;
    avgDayRating: number | null;
    ratedDaysCount: number;
    moodDistribution: Array<{ mood: string; label: string; count: number }>;
    ratingTrend: Array<{ date: string; label: string; rating: number }>;
  };
  dailyHeatmap: DailyActivityHeatmapPoint[];
  weeklyConsistency: WeeklyConsistencyPoint[];
  inspectNotes: Array<{
    id: string;
    localDate: string;
    lifecycleStatus: string;
    dayRating: number | null;
    mood: string | null;
  }>;
}

export interface DomainLearningProgressItem {
  domainId: string | null;
  domainName: string;
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  onHold: number;
  completionRate: number;
  journalEntriesInRange: number;
}

export interface CategoryLearningActivityItem {
  categoryId: string;
  categoryName: string;
  domainName: string;
  itemsCount: number;
  completedCount: number;
  journalEntriesInRange: number;
  referencesInRange: number;
  activityScore: number;
}

export interface LearningActivityPoint {
  date: string;
  label: string;
  started: number;
  completed: number;
  journalEntries: number;
  referencesAdded: number;
}

export interface LearningAnalytics {
  totalItems: number;
  startedInRange: number;
  completedInRange: number;
  startedComparison: AnalyticsKpiDelta;
  completedComparison: AnalyticsKpiDelta;
  inProgressCount: number;
  pendingCount: number;
  onHoldCount: number;
  overallCompletionRate: number;
  journalEntriesInRange: number;
  referencesInRange: number;
  activeLearningDaysInRange: number;
  domainProgress: DomainLearningProgressItem[];
  activityOverTime: LearningActivityPoint[];
  topCategories: CategoryLearningActivityItem[];
  referenceTypes: Array<{ type: string; label: string; count: number }>;
  inspectItems: Array<{
    id: string;
    title: string;
    domainName: string;
    status: string;
    priority: string;
    startDate: string | null;
    completedAt: string | null;
  }>;
}

export interface MilestoneAnalyticsItem {
  id: string;
  title: string;
  status: string;
  priority: string;
  domainName: string | null;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  totalObjectives: number;
  completedObjectives: number;
  completionPercentage: number;
  daysRemaining: number | null;
  isOverdue: boolean;
}

export interface PersonalGrowthAnalytics {
  milestones: {
    total: number;
    activeCount: number;
    completedCount: number;
    completedInRange: number;
    notStartedCount: number;
    inProgressCount: number;
    onHoldCount: number;
    cancelledCount: number;
    overdueCount: number;
    averageProgress: number;
    statusBreakdown: StatusBreakdownItem[];
    items: MilestoneAnalyticsItem[];
  };
  goals: {
    year: number;
    total: number;
    achievedCount: number;
    onTrackCount: number;
    needsPushCount: number;
    atRiskCount: number;
    averageProgress: number;
    byTier: Array<{
      tier: string;
      label: string;
      count: number;
      averageProgress: number;
    }>;
    items: Array<{
      id: string;
      title: string;
      pillar: string;
      tier: string;
      quarter: string;
      currentValue: number;
      targetValue: number;
      unit: string;
      momentum: string;
      progressPercent: number;
    }>;
  };
  pillars: Array<{
    pillar: string;
    shortName: string;
    currentScore: number;
    targetScore: number;
    gap: number;
  }>;
}

export interface AnalyticsDashboardPayload {
  persistenceReady: boolean;
  timezone: string;
  todayDate: string;
  dateRange: AnalyticsDateRange;
  productivity: ProductivityAnalytics;
  consistency: ConsistencyAnalytics;
  learning: LearningAnalytics;
  personalGrowth: PersonalGrowthAnalytics;
}
