import { differenceInCalendarDays, parseISO } from "date-fns";
import type {
  MilestoneDashboardStats,
  MilestoneLinkedLearningItem,
  MilestoneLinkedTask,
  MilestoneProgressEvent,
  MilestoneProgressSummary,
  MilestoneRecord,
} from "@/types/milestones";

const UPCOMING_DEADLINE_WINDOW_DAYS = 14;

export function computeDaysRemaining(
  targetDate: string | null,
  todayDate: string
): number | null {
  if (!targetDate) return null;
  try {
    return differenceInCalendarDays(parseISO(targetDate), parseISO(todayDate));
  } catch {
    return null;
  }
}

export function computeMilestoneProgress(
  milestone: MilestoneRecord,
  linkedTasks: MilestoneLinkedTask[],
  linkedLearningItems: MilestoneLinkedLearningItem[],
  todayDate: string
): MilestoneProgressSummary {
  const activeTasks = linkedTasks.filter(
    (t) =>
      t.milestoneId === milestone.id &&
      !t.archivedAt &&
      t.status !== "cancelled"
  );
  const activeLearning = linkedLearningItems.filter(
    (l) => l.milestoneId === milestone.id
  );

  const completedTasks = activeTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const inProgressTasks = activeTasks.filter(
    (t) => t.status === "in_progress"
  ).length;
  const pendingTasks = activeTasks.length - completedTasks;

  const completedLearningItems = activeLearning.filter(
    (l) => l.status === "completed"
  ).length;
  const inProgressLearning = activeLearning.filter(
    (l) => l.status === "in_progress"
  ).length;
  const pendingLearningItems = activeLearning.length - completedLearningItems;

  const totalTasks = activeTasks.length;
  const totalLearningItems = activeLearning.length;
  const totalObjectives = totalTasks + totalLearningItems;
  const completedObjectives = completedTasks + completedLearningItems;
  const pendingObjectives = totalObjectives - completedObjectives;
  const inProgressObjectives = inProgressTasks + inProgressLearning;

  const completionPercentage =
    totalObjectives > 0
      ? Math.round((completedObjectives / totalObjectives) * 100)
      : milestone.status === "completed"
        ? 100
        : 0;

  const daysRemaining = computeDaysRemaining(milestone.targetDate, todayDate);
  const isTerminal =
    milestone.status === "completed" ||
    milestone.status === "cancelled" ||
    Boolean(milestone.archivedAt);

  const isOverdue = !isTerminal && daysRemaining !== null && daysRemaining < 0;
  const isDueSoon =
    !isTerminal &&
    daysRemaining !== null &&
    daysRemaining >= 0 &&
    daysRemaining <= UPCOMING_DEADLINE_WINDOW_DAYS;

  return {
    totalObjectives,
    completedObjectives,
    pendingObjectives,
    inProgressObjectives,
    totalTasks,
    completedTasks,
    pendingTasks,
    totalLearningItems,
    completedLearningItems,
    pendingLearningItems,
    completionPercentage,
    daysRemaining,
    isOverdue,
    isDueSoon,
  };
}

export function computeMilestoneDashboardStats(
  milestones: MilestoneRecord[],
  linkedTasks: MilestoneLinkedTask[],
  linkedLearningItems: MilestoneLinkedLearningItem[],
  archivedMilestones: MilestoneRecord[],
  todayDate: string
): MilestoneDashboardStats {
  let notStartedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let onHoldCount = 0;
  let overdueCount = 0;
  let upcomingDeadlinesCount = 0;

  let totalObjectives = 0;
  let completedObjectives = 0;
  let pendingObjectives = 0;
  let percentageSum = 0;

  for (const milestone of milestones) {
    if (milestone.status === "not_started") notStartedCount += 1;
    else if (milestone.status === "in_progress") inProgressCount += 1;
    else if (milestone.status === "completed") completedCount += 1;
    else if (milestone.status === "on_hold") onHoldCount += 1;

    const progress = computeMilestoneProgress(
      milestone,
      linkedTasks,
      linkedLearningItems,
      todayDate
    );

    if (progress.isOverdue) overdueCount += 1;
    if (progress.isDueSoon) upcomingDeadlinesCount += 1;

    totalObjectives += progress.totalObjectives;
    completedObjectives += progress.completedObjectives;
    pendingObjectives += progress.pendingObjectives;
    percentageSum += progress.completionPercentage;
  }

  const overallCompletionPercentage =
    totalObjectives > 0
      ? Math.round((completedObjectives / totalObjectives) * 100)
      : milestones.length > 0
        ? Math.round(percentageSum / milestones.length)
        : 0;

  return {
    totalActive: milestones.length,
    notStartedCount,
    inProgressCount,
    completedCount,
    onHoldCount,
    archivedCount: archivedMilestones.length,
    overdueCount,
    upcomingDeadlinesCount,
    overallCompletionPercentage,
    totalObjectives,
    completedObjectives,
    pendingObjectives,
  };
}

export function getOverdueMilestones(
  milestones: MilestoneRecord[],
  linkedTasks: MilestoneLinkedTask[],
  linkedLearningItems: MilestoneLinkedLearningItem[],
  todayDate: string
): MilestoneRecord[] {
  return milestones
    .filter((m) => {
      const progress = computeMilestoneProgress(
        m,
        linkedTasks,
        linkedLearningItems,
        todayDate
      );
      return progress.isOverdue;
    })
    .sort((a, b) => (a.targetDate ?? "").localeCompare(b.targetDate ?? ""));
}

export function getUpcomingDeadlineMilestones(
  milestones: MilestoneRecord[],
  linkedTasks: MilestoneLinkedTask[],
  linkedLearningItems: MilestoneLinkedLearningItem[],
  todayDate: string,
  withinDays = UPCOMING_DEADLINE_WINDOW_DAYS
): MilestoneRecord[] {
  return milestones
    .filter((m) => {
      if (m.status === "completed" || m.status === "cancelled") return false;
      const days = computeDaysRemaining(m.targetDate, todayDate);
      return days !== null && days >= 0 && days <= withinDays;
    })
    .sort((a, b) => (a.targetDate ?? "").localeCompare(b.targetDate ?? ""));
}

export function getRecentlyCompletedMilestones(
  milestones: MilestoneRecord[],
  limit = 10
): MilestoneRecord[] {
  return milestones
    .filter((m) => m.status === "completed")
    .sort((a, b) =>
      (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt)
    )
    .slice(0, limit);
}

export function buildMilestoneProgressHistory(
  milestones: MilestoneRecord[],
  linkedTasks: MilestoneLinkedTask[],
  linkedLearningItems: MilestoneLinkedLearningItem[],
  milestoneIdFilter?: string
): MilestoneProgressEvent[] {
  const milestoneMap = new Map(milestones.map((m) => [m.id, m]));
  const events: MilestoneProgressEvent[] = [];

  for (const m of milestones) {
    if (milestoneIdFilter && m.id !== milestoneIdFilter) continue;

    events.push({
      id: `m-created-${m.id}`,
      milestoneId: m.id,
      milestoneTitle: m.title,
      type: "milestone_created",
      title: "Milestone created",
      summary: m.title,
      activityDate: m.createdAt.slice(0, 10),
      timestamp: m.createdAt,
    });

    if (m.status === "completed" && m.completedAt) {
      events.push({
        id: `m-completed-${m.id}`,
        milestoneId: m.id,
        milestoneTitle: m.title,
        type: "milestone_completed",
        title: "Milestone completed",
        summary: m.title,
        activityDate: m.completedAt.slice(0, 10),
        timestamp: m.completedAt,
      });
    }
  }

  for (const t of linkedTasks) {
    if (milestoneIdFilter && t.milestoneId !== milestoneIdFilter) continue;
    const m = milestoneMap.get(t.milestoneId);
    if (!m) continue;

    events.push({
      id: `mt-linked-${t.linkId}`,
      milestoneId: m.id,
      milestoneTitle: m.title,
      type: "task_linked",
      title: "Task linked",
      summary: t.title,
      activityDate: t.linkedAt.slice(0, 10),
      timestamp: t.linkedAt,
    });

    if (t.status === "completed" && t.completedAt) {
      events.push({
        id: `mt-completed-${t.linkId}`,
        milestoneId: m.id,
        milestoneTitle: m.title,
        type: "task_completed",
        title: "Task completed",
        summary: t.title,
        activityDate: t.completedAt.slice(0, 10),
        timestamp: t.completedAt,
      });
    }
  }

  for (const l of linkedLearningItems) {
    if (milestoneIdFilter && l.milestoneId !== milestoneIdFilter) continue;
    const m = milestoneMap.get(l.milestoneId);
    if (!m) continue;

    events.push({
      id: `ml-linked-${l.linkId}`,
      milestoneId: m.id,
      milestoneTitle: m.title,
      type: "learning_linked",
      title: "Learning topic linked",
      summary: l.title,
      activityDate: l.linkedAt.slice(0, 10),
      timestamp: l.linkedAt,
    });

    if (l.status === "completed" && l.completedAt) {
      events.push({
        id: `ml-completed-${l.linkId}`,
        milestoneId: m.id,
        milestoneTitle: m.title,
        type: "learning_completed",
        title: "Learning topic completed",
        summary: l.title,
        activityDate: l.completedAt.slice(0, 10),
        timestamp: l.completedAt,
      });
    }
  }

  return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
