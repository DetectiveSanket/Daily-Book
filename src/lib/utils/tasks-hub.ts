import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
} from "@/types/end-note";
import type { LearningStatus } from "@/types/learning";
import {
  TASK_HUB_TABS,
  type TaskHubTab,
  type TasksHubCounts,
  type UnifiedTaskRecord,
} from "@/types/tasks";

export interface RawCanonicalTaskRow {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  source: string;
  original_scheduled_date: string;
  current_scheduled_date: string;
  completed_at: string | null;
  postponement_count: number;
  created_at: string;
  updated_at: string;
}

export interface RawDailyActivityRow {
  id: string;
  daily_note_id: string;
  task_id: string | null;
  recurrence_rule_id: string | null;
  title: string;
  notes: string | null;
  activity_kind: ActivityKind;
  scheduled_date: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  is_focus: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RawLearningTopicRow {
  id: string;
  domain_id: string | null;
  title: string;
  description: string | null;
  priority: ActivityPriority;
  status: LearningStatus;
  start_date?: string | null;
  target_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TaskStatusOverrideMap = Record<string, "not_started" | "on_hold">;

export function parseTaskStatusOverrides(raw: unknown): TaskStatusOverrideMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: TaskStatusOverrideMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (val === "not_started" || val === "on_hold") {
      out[key] = val;
    }
  }
  return out;
}

export function resolveOverriddenStatus(
  baseStatus: ActivityStatus,
  overrides: TaskStatusOverrideMap | undefined,
  ...candidateIds: Array<string | null | undefined>
): ActivityStatus {
  if (!overrides) return baseStatus;
  for (const id of candidateIds) {
    if (id && overrides[id]) {
      return overrides[id];
    }
  }
  return baseStatus;
}

/**
 * Maps a Learning Topic status (`pending` = "Not Started", `on_hold` = "On Hold", etc.)
 * into its corresponding Tasks Hub ActivityStatus.
 */
export function mapLearningStatusToTaskStatus(
  status: LearningStatus | string
): ActivityStatus {
  switch (status) {
    case "in_progress":
      return "in_progress";
    case "on_hold":
      return "on_hold";
    case "completed":
      return "completed";
    case "not_started":
    case "pending":
    default:
      return "not_started";
  }
}

export function mapTaskStatusToLearningStatus(
  status: ActivityStatus
): LearningStatus {
  switch (status) {
    case "in_progress":
      return "in_progress";
    case "on_hold":
    case "blocked":
    case "postponed":
      return "on_hold";
    case "completed":
      return "completed";
    case "not_started":
    case "pending":
    case "cancelled":
    default:
      return "pending";
  }
}

/**
 * Returns true when a task should remain visible in active daily planning lists
 * (Home Task Manager, Today's Plan, Tomorrow's Focus).
 * Completed, on_hold, postponed, and cancelled tasks move out of active lists into the Tasks Hub.
 */
export function isActiveDailyTaskStatus(status: string): boolean {
  return (
    status === "not_started" ||
    status === "pending" ||
    status === "in_progress" ||
    status === "blocked"
  );
}

/**
 * Returns true ONLY for statuses that should automatically carry forward to the
 * next day if left unfinished (`pending` and `in_progress`).
 * Parked statuses (`not_started`, `on_hold`, `blocked`) and terminal/rescheduled
 * statuses (`completed`, `postponed`, `cancelled`) never snowball automatically.
 */
export function shouldAutoCarryForwardStatus(status: string): boolean {
  return status === "pending" || status === "in_progress";
}

export function isValidTaskHubTab(
  value: string | undefined | null
): value is TaskHubTab {
  return Boolean(value && (TASK_HUB_TABS as readonly string[]).includes(value));
}

/**
 * Assigns each unified task record to strictly one tab in the Tasks Hub.
 */
export function classifyTaskHubTab(
  item: Pick<UnifiedTaskRecord, "status" | "postponementCount" | "scheduledDate">,
  todayDate: string
): TaskHubTab {
  switch (item.status) {
    case "completed":
      return "completed";
    case "not_started":
      return "not_started";
    case "in_progress":
      return "in_progress";
    case "on_hold":
      return "on_hold";
    case "blocked":
      return "blocked";
    case "cancelled":
      return "cancelled";
    case "postponed":
      return "postponed";
    case "pending":
    default:
      if (item.postponementCount > 0 && item.scheduledDate > todayDate) {
        return "postponed";
      }
      return "pending";
  }
}

export function computeTasksHubCounts(
  items: readonly UnifiedTaskRecord[],
  todayDate: string
): TasksHubCounts {
  const counts: TasksHubCounts = {
    total: items.length,
    completed: 0,
    not_started: 0,
    pending: 0,
    in_progress: 0,
    on_hold: 0,
    blocked: 0,
    postponed: 0,
    cancelled: 0,
  };

  for (const item of items) {
    const tab = classifyTaskHubTab(item, todayDate);
    counts[tab] += 1;
  }

  return counts;
}

function scoreActivityAuthoritativeness(row: RawDailyActivityRow): number {
  switch (row.status) {
    case "completed":
      return 50;
    case "in_progress":
      return 40;
    case "blocked":
      return 38;
    case "on_hold":
      return 37;
    case "not_started":
      return 36;
    case "pending":
      return 35;
    case "cancelled":
      return 25;
    case "postponed":
    default:
      return 10;
  }
}

function pickPrimaryActivity(rows: RawDailyActivityRow[]): RawDailyActivityRow {
  return [...rows].sort((a, b) => {
    const scoreDiff =
      scoreActivityAuthoritativeness(b) - scoreActivityAuthoritativeness(a);
    if (scoreDiff !== 0) return scoreDiff;
    if (b.scheduled_date !== a.scheduled_date) {
      return b.scheduled_date.localeCompare(a.scheduled_date);
    }
    return b.updated_at.localeCompare(a.updated_at);
  })[0];
}

function pickEarliestIso(
  a: string | null | undefined,
  b: string | null | undefined
): string {
  if (!a) return b ?? new Date().toISOString();
  if (!b) return a;
  return a <= b ? a : b;
}

/**
 * Merges canonical `tasks`, `daily_activities`, and optional `learning_items`
 * into a deduplicated list of UnifiedTaskRecords.
 */
export function buildUnifiedTasksList(params: {
  tasks: readonly RawCanonicalTaskRow[];
  activities: readonly RawDailyActivityRow[];
  learningItems?: readonly RawLearningTopicRow[];
  domains?: readonly { id: string; name: string }[];
  statusOverrides?: TaskStatusOverrideMap;
}): UnifiedTaskRecord[] {
  const {
    tasks,
    activities,
    learningItems = [],
    domains = [],
    statusOverrides,
  } = params;

  const taskById = new Map<string, RawCanonicalTaskRow>();
  for (const t of tasks) {
    taskById.set(t.id, t);
  }

  const domainNameById = new Map<string, string>();
  for (const d of domains) {
    domainNameById.set(d.id, d.name);
  }

  const activitiesByTaskId = new Map<string, RawDailyActivityRow[]>();
  const standaloneActivities: RawDailyActivityRow[] = [];

  for (const act of activities) {
    if (act.task_id) {
      const list = activitiesByTaskId.get(act.task_id) ?? [];
      list.push(act);
      activitiesByTaskId.set(act.task_id, list);
    } else {
      standaloneActivities.push(act);
    }
  }

  const unified: UnifiedTaskRecord[] = [];
  const handledTaskIds = new Set<string>();

  // 1. Linked tasks with one or more daily_activities occurrences
  for (const [taskId, actRows] of activitiesByTaskId.entries()) {
    handledTaskIds.add(taskId);
    const primary = pickPrimaryActivity(actRows);
    const canonical = taskById.get(taskId);

    let earliestActivityCreated = primary.created_at;
    for (const r of actRows) {
      earliestActivityCreated = pickEarliestIso(
        earliestActivityCreated,
        r.created_at
      );
    }

    const createdAt = canonical
      ? pickEarliestIso(canonical.created_at, earliestActivityCreated)
      : earliestActivityCreated;

    const status = resolveOverriddenStatus(
      primary.status,
      statusOverrides,
      primary.id,
      taskId
    );
    const completedAt =
      status === "completed"
        ? primary.completed_at ?? canonical?.completed_at ?? primary.updated_at
        : null;

    unified.push({
      id: primary.id,
      itemKind: "task",
      activityId: primary.id,
      taskId,
      learningItemId: null,
      dailyNoteId: primary.daily_note_id,
      recurrenceRuleId: primary.recurrence_rule_id ?? null,
      title: primary.title || canonical?.title || "Untitled task",
      notes: primary.notes ?? canonical?.description ?? "",
      category:
        canonical?.category ??
        (primary.is_focus
          ? "Deep Work"
          : primary.activity_kind === "unplanned"
            ? "Unplanned"
            : null),
      source: canonical?.source ?? "end_note",
      activityKind: primary.activity_kind,
      priority: primary.priority,
      status,
      isFocus: Boolean(primary.is_focus),
      scheduledDate: primary.scheduled_date,
      originalScheduledDate:
        canonical?.original_scheduled_date ?? primary.scheduled_date,
      postponementCount: Number(canonical?.postponement_count ?? 0),
      createdAt,
      completedAt,
      updatedAt: primary.updated_at,
    });
  }

  // 2. Canonical tasks that have no daily_activities row yet
  for (const t of tasks) {
    if (handledTaskIds.has(t.id)) continue;
    const status = resolveOverriddenStatus(t.status, statusOverrides, t.id);
    unified.push({
      id: t.id,
      itemKind: "task",
      activityId: null,
      taskId: t.id,
      learningItemId: null,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: t.title,
      notes: t.description ?? "",
      category: t.category,
      source: t.source,
      activityKind: "planned",
      priority: t.priority,
      status,
      isFocus: false,
      scheduledDate: t.current_scheduled_date,
      originalScheduledDate: t.original_scheduled_date,
      postponementCount: Number(t.postponement_count ?? 0),
      createdAt: t.created_at,
      completedAt:
        status === "completed" ? t.completed_at ?? t.updated_at : null,
      updatedAt: t.updated_at,
    });
  }

  // 3. Standalone daily_activities (e.g. unplanned activities where task_id is null)
  for (const act of standaloneActivities) {
    const status = resolveOverriddenStatus(act.status, statusOverrides, act.id);
    unified.push({
      id: act.id,
      itemKind: "task",
      activityId: act.id,
      taskId: null,
      learningItemId: null,
      dailyNoteId: act.daily_note_id,
      recurrenceRuleId: act.recurrence_rule_id ?? null,
      title: act.title,
      notes: act.notes ?? "",
      category:
        act.activity_kind === "unplanned"
          ? "Unplanned"
          : act.is_focus
            ? "Deep Work"
            : null,
      source: act.activity_kind === "unplanned" ? "unplanned" : "end_note",
      activityKind: act.activity_kind,
      priority: act.priority,
      status,
      isFocus: Boolean(act.is_focus),
      scheduledDate: act.scheduled_date,
      originalScheduledDate: act.scheduled_date,
      postponementCount: 0,
      createdAt: act.created_at,
      completedAt:
        status === "completed" ? act.completed_at ?? act.updated_at : null,
      updatedAt: act.updated_at,
    });
  }

  // 4. Learning Topics (`learning_items`) so Not Started, On Hold, In Progress,
  //    and Completed learning items also appear in Tasks Hub with a separate filter option
  for (const li of learningItems) {
    const status = mapLearningStatusToTaskStatus(li.status);
    const domainName = li.domain_id ? domainNameById.get(li.domain_id) : null;
    const createdDate = li.created_at.slice(0, 10);
    const scheduledDate = li.target_date ?? li.start_date ?? createdDate;

    unified.push({
      id: `learning-${li.id}`,
      itemKind: "learning_topic",
      activityId: null,
      taskId: null,
      learningItemId: li.id,
      dailyNoteId: null,
      recurrenceRuleId: null,
      title: li.title,
      notes: li.description ?? "",
      category: domainName ?? "Learning",
      source: "learning",
      activityKind: "planned",
      priority: li.priority ?? "medium",
      status,
      isFocus: false,
      scheduledDate,
      originalScheduledDate: li.start_date ?? createdDate,
      postponementCount: 0,
      createdAt: li.created_at,
      completedAt:
        status === "completed" ? li.completed_at ?? li.updated_at : null,
      updatedAt: li.updated_at,
    });
  }

  return unified;
}

export function formatTaskTimestamp(
  iso: string | null | undefined,
  timezone: string
): string {
  if (!iso) return "—";
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone || "UTC",
    }).format(date);
  } catch {
    return iso;
  }
}

export function computeCompletionLeadTimeLabel(
  createdAt: string | null | undefined,
  completedAt: string | null | undefined
): string | null {
  if (!createdAt || !completedAt) return null;
  const startMs = Date.parse(createdAt);
  const endMs = Date.parse(completedAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;

  const diffMs = Math.max(0, endMs - startMs);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Completed within a minute";
  if (diffMins < 60) return `Took ${diffMins}m`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    const remMins = diffMins % 60;
    return remMins > 0 ? `Took ${diffHours}h ${remMins}m` : `Took ${diffHours}h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? "Took 1 day" : `Took ${diffDays} days`;
}
