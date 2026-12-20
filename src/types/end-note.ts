export type DailyNoteMood =
  | "energized"
  | "focused"
  | "calm"
  | "neutral"
  | "tired"
  | "stressed"
  | "low";

export type DailyNoteLifecycleStatus = "draft" | "in_progress" | "reviewed";

export type ActivityKind = "planned" | "unplanned";

export type ActivityPriority = "low" | "medium" | "high";

export type ActivityStatus =
  | "not_started"
  | "pending"
  | "in_progress"
  | "on_hold"
  | "completed"
  | "postponed"
  | "blocked"
  | "cancelled";

export interface CustomNoteSection {
  id: string;
  title: string;
  content: string;
}

export interface DailyNoteRecord {
  id: string;
  userId: string;
  localDate: string; // YYYY-MM-DD
  timezone: string;
  title: string;
  slogan: string;
  overallSummary: string;
  accomplishmentsNote: string;
  pendingNote: string;
  wentWellNote: string;
  challengesNote: string;
  learningNote: string;
  unplannedNote: string;
  tomorrowNote: string;
  mood: DailyNoteMood | null;
  dayRating: number | null;
  lifecycleStatus: DailyNoteLifecycleStatus;
  reviewedAt: string | null;
  customSections: CustomNoteSection[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyActivityRecord {
  id: string;
  dailyNoteId: string;
  taskId: string | null;
  recurrenceRuleId: string | null;
  occurrenceKey: string | null;
  carriedFromActivityId: string | null;
  title: string;
  notes: string;
  activityKind: ActivityKind;
  sectionKey: string;
  scheduledDate: string; // YYYY-MM-DD
  priority: ActivityPriority;
  status: ActivityStatus;
  isFocus: boolean;
  sortOrder: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined from canonical `tasks` table when taskId is present
  originalScheduledDate: string | null;
  postponementCount: number;
}

export interface EndNoteAttachment {
  id: string;
  ownerRecordType: "daily_note" | "daily_activity";
  ownerRecordId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  signedUrl: string | null;
  createdAt: string;
}

export interface DailyNoteSummaryItem {
  id: string;
  localDate: string;
  title: string;
  slogan: string;
  overallSummary: string;
  learningNote: string;
  mood: DailyNoteMood | null;
  dayRating: number | null;
  lifecycleStatus: DailyNoteLifecycleStatus;
  plannedCount: number;
  completedCount: number;
  pendingCount: number;
  postponedCount: number;
  unplannedCount: number;
  attachmentCount: number;
  updatedAt: string;
}

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly";

export type RecurrenceEditScope = "future_only" | "entire_rule";

export interface RecurrenceRuleRecord {
  id: string;
  userId: string;
  templateTaskId: string | null;
  title: string;
  description: string;
  category: string | null;
  priority: ActivityPriority;
  frequency: RecurrenceFrequency;
  intervalCount: number;
  weekdays: number[] | null;
  dayOfMonth: number | null;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  timezone: string;
  isActive: boolean;
  lastGeneratedDate: string | null;
  nextGenerationAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EndNoteWorkspaceSeed {
  todayDate: string; // User's current local date YYYY-MM-DD
  selectedDate: string; // Active note date YYYY-MM-DD
  timezone: string;
  persistenceReady: boolean;
  persistenceError?: string;
  note: DailyNoteRecord | null;
  activities: DailyActivityRecord[];
  allActivities: DailyActivityRecord[];
  attachments: EndNoteAttachment[];
  summaries: DailyNoteSummaryItem[];
  recurrenceRules: RecurrenceRuleRecord[];
  domains?: Array<{ id: string; name: string }>;
}

export type TaskHistoryEventType =
  | "created"
  | "status_changed"
  | "priority_changed"
  | "rescheduled"
  | "carried_forward"
  | "postponed"
  | "completed"
  | "reopened"
  | "archived";

export interface TaskHistoryRecord {
  id: string;
  taskId: string | null;
  dailyActivityId: string | null;
  eventType: TaskHistoryEventType;
  fromDate: string | null;
  toDate: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  previousPriority: string | null;
  newPriority: string | null;
  reason: string | null;
  createdAt: string;
}
