import type {
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";

export interface ExistingTaskCandidate {
  id: string;
  title: string;
  description: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  currentScheduledDate: string;
  originalScheduledDate: string;
  postponementCount: number;
}

export interface TomorrowsFocusSeed {
  todayDate: string;
  defaultTomorrowDate: string;
  selectedDate: string;
  timezone: string;
  dailyNoteId: string | null;
  intentionNote: string;
  topPriorities: DailyActivityRecord[];
  additionalTasks: DailyActivityRecord[];
  existingTasksPool: ExistingTaskCandidate[];
  todayPendingActivities: DailyActivityRecord[];
  carriedTaskIdsOnSelectedDate: string[];
  persistenceReady: boolean;
}

export interface HomeTomorrowsFocusSummary {
  tomorrowDate: string;
  topPriorities: Array<{
    id: string;
    title: string;
    priority: ActivityPriority;
    status: ActivityStatus;
  }>;
  totalPlannedCount: number;
  intentionNote: string;
}
