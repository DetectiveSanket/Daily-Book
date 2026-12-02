import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
} from "date-fns";
import {
  classifyTimePeriod,
  enumerateDatesInRange,
  formatShortDate,
  getLocalHourInTimezone,
} from "./analytics-date";
import { getLocalDateInTimezone } from "./date";
import type {
  AnalyticsDailyNoteRecord,
  AnalyticsDashboardPayload,
  AnalyticsDateRange,
  AnalyticsKpiDelta,
  AnalyticsLearningItemRecord,
  AnalyticsSourceDataset,
  AnalyticsTaskRecord,
  CategoryLearningActivityItem,
  CategoryProductivityItem,
  ConsistencyAnalytics,
  DailyActivityHeatmapPoint,
  DailyCompletionTrendPoint,
  DomainLearningProgressItem,
  LearningActivityPoint,
  LearningAnalytics,
  MilestoneAnalyticsItem,
  PersonalGrowthAnalytics,
  PlannedVsActualPoint,
  PostponedTaskSummary,
  ProductivityAnalytics,
  StatusBreakdownItem,
  TimePeriodProductivityPoint,
  WeekdayProductivityPoint,
  WeeklyCompletionTrendPoint,
  WeeklyConsistencyPoint,
} from "@/types/analytics";

const WEEKDAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const MOOD_LABELS: Record<string, string> = {
  energized: "Energized",
  focused: "Focused",
  calm: "Calm",
  neutral: "Neutral",
  tired: "Tired",
  stressed: "Stressed",
  low: "Low",
};

const REFERENCE_TYPE_LABELS: Record<string, string> = {
  article: "Article",
  documentation: "Docs",
  video: "Video",
  book: "Book",
  course: "Course",
  other: "Other",
};

const CONVERTED_TYPE_LABELS: Record<string, string> = {
  task: "Task",
  learning_item: "Learning",
  daily_activity: "Activity",
  daily_note: "END Note",
  milestone: "Milestone",
};

const PILLAR_SHORT_NAMES: Record<string, string> = {
  "Career & Craft": "Career",
  "Health & Energy": "Health",
  "Learning & Mind": "Learning",
  "Wealth & Freedom": "Wealth",
  Relationships: "Relations",
  "Inner Peace": "Peace",
};

export function computeKpiDelta(
  current: number,
  previous: number
): AnalyticsKpiDelta {
  const delta = current - previous;
  const deltaPercent =
    previous > 0 ? Math.round((delta / previous) * 100) : current > 0 ? 100 : null;
  return { current, previous, delta, deltaPercent };
}

function isDateInRange(dateStr: string | null | undefined, from: string, to: string): boolean {
  if (!dateStr) return false;
  return dateStr >= from && dateStr <= to;
}

function getTaskEffectiveCompletedDate(
  task: AnalyticsTaskRecord,
  timezone: string
): string | null {
  if (task.status !== "completed") return null;
  if (task.completedAt) {
    return getLocalDateInTimezone(timezone, new Date(task.completedAt));
  }
  return task.currentScheduledDate;
}

function getTasksInRange(
  tasks: AnalyticsTaskRecord[],
  from: string,
  to: string,
  timezone: string
): AnalyticsTaskRecord[] {
  const seen = new Set<string>();
  const result: AnalyticsTaskRecord[] = [];
  for (const task of tasks) {
    if (seen.has(task.id)) continue;
    const completedDate = getTaskEffectiveCompletedDate(task, timezone);
    if (
      isDateInRange(task.currentScheduledDate, from, to) ||
      isDateInRange(task.originalScheduledDate, from, to) ||
      isDateInRange(completedDate, from, to)
    ) {
      seen.add(task.id);
      result.push(task);
    }
  }
  return result;
}

function getTaskAnchorDate(
  task: AnalyticsTaskRecord,
  timezone: string
): string {
  return getTaskEffectiveCompletedDate(task, timezone) ?? task.currentScheduledDate;
}

function computeLongestStreakFromDates(sortedUniqueDates: string[]): number {
  if (sortedUniqueDates.length === 0) return 0;
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sortedUniqueDates) {
    if (prev && differenceInCalendarDays(parseISO(d), parseISO(prev)) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }
  return longest;
}

export function computeProductivityAnalytics(
  dataset: AnalyticsSourceDataset,
  range: AnalyticsDateRange,
  timezone: string
): ProductivityAnalytics {
  const { from, to, prevFrom, prevTo } = range;

  const tasksInRange = getTasksInRange(dataset.tasks, from, to, timezone);
  const prevTasks = getTasksInRange(dataset.tasks, prevFrom, prevTo, timezone);

  const completedTasks = tasksInRange.filter((t) => t.status === "completed").length;
  const pendingTasks = tasksInRange.filter((t) => t.status === "pending").length;
  const inProgressTasks = tasksInRange.filter((t) => t.status === "in_progress").length;
  const postponedStatusTasks = tasksInRange.filter((t) => t.status === "postponed").length;
  const blockedTasks = tasksInRange.filter((t) => t.status === "blocked").length;
  const cancelledTasks = tasksInRange.filter((t) => t.status === "cancelled").length;

  const actionableTotal = tasksInRange.length - cancelledTasks;
  const completionRate =
    actionableTotal > 0 ? Math.round((completedTasks / actionableTotal) * 100) : 0;

  const prevCompleted = prevTasks.filter((t) => t.status === "completed").length;
  const prevCancelled = prevTasks.filter((t) => t.status === "cancelled").length;
  const prevActionable = prevTasks.length - prevCancelled;
  const prevCompletionRate =
    prevActionable > 0 ? Math.round((prevCompleted / prevActionable) * 100) : 0;

  const totalTasks = tasksInRange.length;

  const statusDefs: Array<{ key: string; label: string; count: number }> = [
    { key: "completed", label: "Completed", count: completedTasks },
    { key: "in_progress", label: "In Progress", count: inProgressTasks },
    { key: "pending", label: "Pending", count: pendingTasks },
    { key: "postponed", label: "Postponed", count: postponedStatusTasks },
    { key: "blocked", label: "Blocked", count: blockedTasks },
    { key: "cancelled", label: "Cancelled", count: cancelledTasks },
  ];

  const statusBreakdown: StatusBreakdownItem[] = statusDefs
    .filter((s) => s.count > 0)
    .map((s) => ({
      ...s,
      percentage: totalTasks > 0 ? Math.round((s.count / totalTasks) * 100) : 0,
    }));

  const priorityBreakdown = (
    [
      { priority: "high", label: "High" },
      { priority: "medium", label: "Medium" },
      { priority: "low", label: "Low" },
    ] as const
  ).map(({ priority, label }) => {
    const items = tasksInRange.filter(
      (t) => t.priority === priority && t.status !== "cancelled"
    );
    const done = items.filter((t) => t.status === "completed").length;
    return {
      priority,
      label,
      total: items.length,
      completed: done,
      pending: items.length - done,
      completionRate: items.length > 0 ? Math.round((done / items.length) * 100) : 0,
    };
  });

  // Category breakdown
  const catMap = new Map<string, { total: number; completed: number }>();
  for (const task of tasksInRange) {
    if (task.status === "cancelled") continue;
    const cat = task.category?.trim() || "General";
    const entry = catMap.get(cat) ?? { total: 0, completed: 0 };
    entry.total += 1;
    if (task.status === "completed") entry.completed += 1;
    catMap.set(cat, entry);
  }
  const categoryBreakdown: CategoryProductivityItem[] = Array.from(
    catMap.entries()
  )
    .map(([category, stats]) => ({
      category,
      total: stats.total,
      completed: stats.completed,
      pending: stats.total - stats.completed,
      completionRate:
        stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Daily & Weekly trends (using canonical tasks anchored to completion or scheduled date)
  const allDates = enumerateDatesInRange(from, to);
  const dailyBucketMap = new Map<
    string,
    { completed: number; pending: number }
  >();
  for (const d of allDates) {
    dailyBucketMap.set(d, { completed: 0, pending: 0 });
  }

  for (const task of tasksInRange) {
    if (task.status === "cancelled") continue;
    const anchor = getTaskAnchorDate(task, timezone);
    const bucket = dailyBucketMap.get(anchor);
    if (!bucket) continue;
    if (task.status === "completed") {
      bucket.completed += 1;
    } else {
      bucket.pending += 1;
    }
  }

  const dailyTrend: DailyCompletionTrendPoint[] = allDates.map((date) => {
    const b = dailyBucketMap.get(date) ?? { completed: 0, pending: 0 };
    const total = b.completed + b.pending;
    return {
      date,
      label: formatShortDate(date),
      completed: b.completed,
      pending: b.pending,
      total,
      completionRate: total > 0 ? Math.round((b.completed / total) * 100) : 0,
    };
  });

  const weeklyMap = new Map<
    string,
    { completed: number; pending: number }
  >();
  for (const dayPoint of dailyTrend) {
    const weekStart = format(
      startOfWeek(parseISO(dayPoint.date), { weekStartsOn: 1 }),
      "yyyy-MM-dd"
    );
    const w = weeklyMap.get(weekStart) ?? { completed: 0, pending: 0 };
    w.completed += dayPoint.completed;
    w.pending += dayPoint.pending;
    weeklyMap.set(weekStart, w);
  }

  const weeklyTrend: WeeklyCompletionTrendPoint[] = Array.from(
    weeklyMap.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, w]) => {
      const total = w.completed + w.pending;
      return {
        weekStart,
        label: `Wk ${formatShortDate(weekStart)}`,
        completed: w.completed,
        pending: w.pending,
        total,
        completionRate: total > 0 ? Math.round((w.completed / total) * 100) : 0,
      };
    });

  // Planned vs Actually Completed (from daily_activities in range)
  const activitiesInRange = dataset.dailyActivities.filter(
    (a) =>
      isDateInRange(a.scheduledDate, from, to) && a.status !== "cancelled"
  );

  // Deduplicate carried-forward occurrences of the same canonical task across the range
  const uniquePlannedByTask = new Map<string, boolean>();
  const uniqueFocusByTask = new Map<string, boolean>();
  let totalUnplannedCompleted = 0;

  const pvaDailyMap = new Map<
    string,
    { planned: number; plannedCompleted: number; unplannedCompleted: number }
  >();
  for (const d of allDates) {
    pvaDailyMap.set(d, { planned: 0, plannedCompleted: 0, unplannedCompleted: 0 });
  }

  for (const act of activitiesInRange) {
    const dedupKey = act.taskId ?? act.id;
    const isCompleted = act.status === "completed";
    const dayBucket = pvaDailyMap.get(act.scheduledDate);

    if (act.activityKind === "planned") {
      const prevDone = uniquePlannedByTask.get(dedupKey) ?? false;
      uniquePlannedByTask.set(dedupKey, prevDone || isCompleted);
      if (act.isFocus) {
        const prevFocusDone = uniqueFocusByTask.get(dedupKey) ?? false;
        uniqueFocusByTask.set(dedupKey, prevFocusDone || isCompleted);
      }
      if (dayBucket) {
        dayBucket.planned += 1;
        if (isCompleted) dayBucket.plannedCompleted += 1;
      }
    } else if (isCompleted) {
      totalUnplannedCompleted += 1;
      if (dayBucket) {
        dayBucket.unplannedCompleted += 1;
      }
    }
  }

  const uniquePlannedTasks = uniquePlannedByTask.size;
  const uniquePlannedCompleted = Array.from(
    uniquePlannedByTask.values()
  ).filter(Boolean).length;
  const focusPlanned = uniqueFocusByTask.size;
  const focusCompleted = Array.from(uniqueFocusByTask.values()).filter(
    Boolean
  ).length;

  const plannedVsActualDaily: PlannedVsActualPoint[] = allDates.map((date) => {
    const b = pvaDailyMap.get(date) ?? {
      planned: 0,
      plannedCompleted: 0,
      unplannedCompleted: 0,
    };
    return {
      date,
      label: formatShortDate(date),
      ...b,
    };
  });

  // Weekday productivity
  const weekdayMap = new Map<string, { completed: number; total: number }>();
  for (const dayName of WEEKDAY_ORDER) {
    weekdayMap.set(dayName, { completed: 0, total: 0 });
  }
  for (const task of tasksInRange) {
    if (task.status === "cancelled") continue;
    const anchor = getTaskAnchorDate(task, timezone);
    const dayName = format(parseISO(anchor), "EEE");
    const entry = weekdayMap.get(dayName);
    if (!entry) continue;
    entry.total += 1;
    if (task.status === "completed") entry.completed += 1;
  }

  const byWeekday: WeekdayProductivityPoint[] = WEEKDAY_ORDER.map((day) => {
    const e = weekdayMap.get(day) ?? { completed: 0, total: 0 };
    return {
      day,
      completed: e.completed,
      total: e.total,
      completionRate: e.total > 0 ? Math.round((e.completed / e.total) * 100) : 0,
    };
  });

  // Time-of-day productivity (from real completedAt timestamps in user's timezone)
  const periodCounts: Record<
    "Morning" | "Afternoon" | "Evening" | "Night",
    number
  > = {
    Morning: 0,
    Afternoon: 0,
    Evening: 0,
    Night: 0,
  };
  let timedCompletionsCount = 0;

  for (const task of tasksInRange) {
    if (task.status !== "completed" || !task.completedAt) continue;
    const completedDate = getLocalDateInTimezone(timezone, new Date(task.completedAt));
    if (!isDateInRange(completedDate, from, to)) continue;
    const hour = getLocalHourInTimezone(timezone, task.completedAt);
    if (hour === null) continue;
    periodCounts[classifyTimePeriod(hour)] += 1;
    timedCompletionsCount += 1;
  }

  // Also include standalone unplanned/unlinked completed activities with completedAt
  for (const act of activitiesInRange) {
    if (act.taskId || act.status !== "completed" || !act.completedAt) continue;
    const completedDate = getLocalDateInTimezone(timezone, new Date(act.completedAt));
    if (!isDateInRange(completedDate, from, to)) continue;
    const hour = getLocalHourInTimezone(timezone, act.completedAt);
    if (hour === null) continue;
    periodCounts[classifyTimePeriod(hour)] += 1;
    timedCompletionsCount += 1;
  }

  const byTimePeriod: TimePeriodProductivityPoint[] = [
    {
      period: "Morning",
      hoursLabel: "5 AM – 12 PM",
      completed: periodCounts.Morning,
      sharePercent:
        timedCompletionsCount > 0
          ? Math.round((periodCounts.Morning / timedCompletionsCount) * 100)
          : 0,
    },
    {
      period: "Afternoon",
      hoursLabel: "12 PM – 5 PM",
      completed: periodCounts.Afternoon,
      sharePercent:
        timedCompletionsCount > 0
          ? Math.round((periodCounts.Afternoon / timedCompletionsCount) * 100)
          : 0,
    },
    {
      period: "Evening",
      hoursLabel: "5 PM – 9 PM",
      completed: periodCounts.Evening,
      sharePercent:
        timedCompletionsCount > 0
          ? Math.round((periodCounts.Evening / timedCompletionsCount) * 100)
          : 0,
    },
    {
      period: "Night",
      hoursLabel: "9 PM – 5 AM",
      completed: periodCounts.Night,
      sharePercent:
        timedCompletionsCount > 0
          ? Math.round((periodCounts.Night / timedCompletionsCount) * 100)
          : 0,
    },
  ];

  // Postponement frequency
  const postponementEventsByTask = new Map<string, number>();
  let eventsInRange = 0;
  let carryForwardEventsInRange = 0;

  for (const ev of dataset.taskHistory) {
    const evDate = getLocalDateInTimezone(timezone, new Date(ev.createdAt));
    if (!isDateInRange(evDate, from, to)) continue;
    if (
      ev.eventType === "postponed" ||
      ev.eventType === "carried_forward" ||
      ev.eventType === "rescheduled"
    ) {
      eventsInRange += 1;
      if (ev.eventType === "carried_forward") {
        carryForwardEventsInRange += 1;
      }
      postponementEventsByTask.set(
        ev.taskId,
        (postponementEventsByTask.get(ev.taskId) ?? 0) + 1
      );
    }
  }

  const taskById = new Map(dataset.tasks.map((t) => [t.id, t]));
  const postponedTaskIds = new Set<string>();
  for (const t of tasksInRange) {
    if (t.postponementCount > 0) postponedTaskIds.add(t.id);
  }
  for (const taskId of postponementEventsByTask.keys()) {
    if (taskById.has(taskId)) postponedTaskIds.add(taskId);
  }

  const topPostponedTasks: PostponedTaskSummary[] = Array.from(postponedTaskIds)
    .map((taskId) => {
      const t = taskById.get(taskId)!;
      return {
        id: t.id,
        title: t.title,
        category: t.category,
        priority: t.priority,
        status: t.status,
        postponementCount: t.postponementCount,
        eventsInRange: postponementEventsByTask.get(t.id) ?? 0,
        originalScheduledDate: t.originalScheduledDate,
        currentScheduledDate: t.currentScheduledDate,
      };
    })
    .sort(
      (a, b) =>
        b.eventsInRange - a.eventsInRange ||
        b.postponementCount - a.postponementCount
    )
    .slice(0, 10);

  const totalPostponementSum = Array.from(postponedTaskIds).reduce(
    (sum, id) => sum + Math.max(taskById.get(id)?.postponementCount ?? 0, postponementEventsByTask.get(id) ?? 0),
    0
  );

  // Inbox capture-to-action flow
  const capturedInRange = dataset.inboxItems.filter((item) =>
    isDateInRange(
      getLocalDateInTimezone(timezone, new Date(item.createdAt)),
      from,
      to
    )
  ).length;
  const processedItemsInRange = dataset.inboxItems.filter(
    (item) =>
      item.status === "processed" &&
      item.processedAt &&
      isDateInRange(
        getLocalDateInTimezone(timezone, new Date(item.processedAt)),
        from,
        to
      )
  );
  const openUnprocessedTotal = dataset.inboxItems.filter(
    (item) => item.status === "new"
  ).length;
  const convertedCounts = new Map<string, number>();
  for (const item of processedItemsInRange) {
    const key = item.convertedRecordType ?? "other";
    convertedCounts.set(key, (convertedCounts.get(key) ?? 0) + 1);
  }

  const inspectTasks = tasksInRange
    .slice()
    .sort((a, b) => b.currentScheduledDate.localeCompare(a.currentScheduledDate))
    .slice(0, 50)
    .map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.status,
      scheduledDate: t.currentScheduledDate,
      completedAt: t.completedAt,
      postponementCount: t.postponementCount,
    }));

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    postponedStatusTasks,
    blockedTasks,
    cancelledTasks,
    completionRate,
    completionComparison: computeKpiDelta(completedTasks, prevCompleted),
    completionRateDelta: completionRate - prevCompletionRate,
    statusBreakdown,
    priorityBreakdown,
    categoryBreakdown,
    dailyTrend,
    weeklyTrend,
    plannedVsActual: {
      uniquePlannedTasks,
      uniquePlannedCompleted,
      plannedCompletionRate:
        uniquePlannedTasks > 0
          ? Math.round((uniquePlannedCompleted / uniquePlannedTasks) * 100)
          : 0,
      totalUnplannedCompleted,
      focusPlanned,
      focusCompleted,
      focusCompletionRate:
        focusPlanned > 0 ? Math.round((focusCompleted / focusPlanned) * 100) : 0,
      dailySeries: plannedVsActualDaily,
    },
    byWeekday,
    byTimePeriod,
    timedCompletionsCount,
    postponement: {
      eventsInRange,
      carryForwardEventsInRange,
      tasksWithPostponements: postponedTaskIds.size,
      avgPostponementsPerPostponedTask:
        postponedTaskIds.size > 0
          ? Number((totalPostponementSum / postponedTaskIds.size).toFixed(1))
          : 0,
      topPostponedTasks,
    },
    inboxFlow: {
      capturedInRange,
      processedInRange: processedItemsInRange.length,
      openUnprocessedTotal,
      conversionRate:
        capturedInRange > 0
          ? Math.round((processedItemsInRange.length / capturedInRange) * 100)
          : 0,
      byConvertedType: Array.from(convertedCounts.entries())
        .map(([type, count]) => ({
          type,
          label: CONVERTED_TYPE_LABELS[type] ?? "Other",
          count,
        }))
        .sort((a, b) => b.count - a.count),
    },
    inspectTasks,
  };
}

export function computeConsistencyAnalytics(
  dataset: AnalyticsSourceDataset,
  range: AnalyticsDateRange,
  todayDate: string,
  timezone: string
): ConsistencyAnalytics {
  const { from, to, prevFrom, prevTo, totalDays } = range;

  const allActiveDates = new Set<string>();
  const tasksDoneByDate = new Map<string, number>();
  const activitiesDoneByDate = new Map<string, number>();
  const journalByDate = new Map<string, number>();
  const noteByDate = new Map<string, AnalyticsDailyNoteRecord>();

  for (const task of dataset.tasks) {
    const completedDate = getTaskEffectiveCompletedDate(task, timezone);
    if (completedDate) {
      allActiveDates.add(completedDate);
      tasksDoneByDate.set(
        completedDate,
        (tasksDoneByDate.get(completedDate) ?? 0) + 1
      );
    }
  }

  for (const act of dataset.dailyActivities) {
    if (act.status === "completed") {
      allActiveDates.add(act.scheduledDate);
      activitiesDoneByDate.set(
        act.scheduledDate,
        (activitiesDoneByDate.get(act.scheduledDate) ?? 0) + 1
      );
    }
  }

  for (const entry of dataset.learningJournalEntries) {
    if (entry.entryDate) {
      allActiveDates.add(entry.entryDate);
      journalByDate.set(
        entry.entryDate,
        (journalByDate.get(entry.entryDate) ?? 0) + 1
      );
    }
  }

  for (const item of dataset.learningItems) {
    if (item.status === "completed" && item.completedAt) {
      const d = getLocalDateInTimezone(timezone, new Date(item.completedAt));
      allActiveDates.add(d);
    }
  }

  for (const note of dataset.dailyNotes) {
    noteByDate.set(note.localDate, note);
    if (note.lifecycleStatus === "reviewed") {
      allActiveDates.add(note.localDate);
    }
  }

  // Current streak ending at todayDate (or yesterday if today has no activity yet)
  let currentStreak = 0;
  let cursor = allActiveDates.has(todayDate)
    ? todayDate
    : format(
        new Date(parseISO(todayDate).getTime() - 86400000),
        "yyyy-MM-dd"
      );
  while (allActiveDates.has(cursor)) {
    currentStreak += 1;
    cursor = format(
      new Date(parseISO(cursor).getTime() - 86400000),
      "yyyy-MM-dd"
    );
  }

  const allSortedDates = Array.from(allActiveDates).sort();
  const longestStreakAllTime = computeLongestStreakFromDates(allSortedDates);

  const datesInRange = enumerateDatesInRange(from, to);
  const activeDatesInRange = datesInRange.filter((d) => allActiveDates.has(d));
  const longestStreakInRange = computeLongestStreakFromDates(activeDatesInRange);

  const prevDates = enumerateDatesInRange(prevFrom, prevTo);
  const prevActiveCount = prevDates.filter((d) => allActiveDates.has(d)).length;

  const dailyHeatmap: DailyActivityHeatmapPoint[] = datesInRange.map((date) => {
    const completedTasks = tasksDoneByDate.get(date) ?? 0;
    const completedActivities = activitiesDoneByDate.get(date) ?? 0;
    const journalEntries = journalByDate.get(date) ?? 0;
    const note = noteByDate.get(date);
    const endNoteStatus = note ? note.lifecycleStatus : "none";
    const noteBonus = endNoteStatus === "reviewed" ? 2 : 0;

    // Avoid double-counting when a completed task also has a linked daily_activity
    const workCount = Math.max(completedTasks, completedActivities);
    const score = workCount + journalEntries + noteBonus;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (score >= 6) level = 4;
    else if (score >= 4) level = 3;
    else if (score >= 2) level = 2;
    else if (score >= 1) level = 1;

    return {
      date,
      label: formatShortDate(date),
      score,
      level,
      completedTasks,
      completedActivities,
      journalEntries,
      endNoteStatus,
      dayRating: note?.dayRating ?? null,
    };
  });

  // Weekly consistency
  const weeklyMap = new Map<string, DailyActivityHeatmapPoint[]>();
  for (const pt of dailyHeatmap) {
    const weekStart = format(
      startOfWeek(parseISO(pt.date), { weekStartsOn: 1 }),
      "yyyy-MM-dd"
    );
    const arr = weeklyMap.get(weekStart) ?? [];
    arr.push(pt);
    weeklyMap.set(weekStart, arr);
  }

  const weeklyConsistency: WeeklyConsistencyPoint[] = Array.from(
    weeklyMap.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, pts]) => {
      const activeDays = pts.filter((p) => p.score > 0).length;
      const totalDaysInBucket = pts.length;
      const completedCount = pts.reduce(
        (sum, p) => sum + Math.max(p.completedTasks, p.completedActivities),
        0
      );
      const reviewedNotes = pts.filter(
        (p) => p.endNoteStatus === "reviewed"
      ).length;
      return {
        weekStart,
        label: `Wk ${formatShortDate(weekStart)}`,
        activeDays,
        totalDaysInBucket,
        consistencyPercent:
          totalDaysInBucket > 0
            ? Math.round((activeDays / totalDaysInBucket) * 100)
            : 0,
        completedCount,
        reviewedNotes,
      };
    });

  // END Notes metrics
  const notesInRange = dataset.dailyNotes.filter((n) =>
    isDateInRange(n.localDate, from, to)
  );
  const reviewedCount = notesInRange.filter(
    (n) => n.lifecycleStatus === "reviewed"
  ).length;
  const draftOrInProgressCount = notesInRange.filter(
    (n) => n.lifecycleStatus !== "reviewed"
  ).length;
  const missingDaysCount = Math.max(
    0,
    totalDays - reviewedCount - draftOrInProgressCount
  );

  const ratedNotes = notesInRange
    .filter((n) => n.dayRating !== null)
    .sort((a, b) => a.localDate.localeCompare(b.localDate));
  const avgDayRating =
    ratedNotes.length > 0
      ? Number(
          (
            ratedNotes.reduce((sum, n) => sum + (n.dayRating ?? 0), 0) /
            ratedNotes.length
          ).toFixed(1)
        )
      : null;

  const moodCounts = new Map<string, number>();
  for (const n of notesInRange) {
    if (!n.mood) continue;
    moodCounts.set(n.mood, (moodCounts.get(n.mood) ?? 0) + 1);
  }
  const moodDistribution = Array.from(moodCounts.entries())
    .map(([mood, count]) => ({
      mood,
      label: MOOD_LABELS[mood] ?? mood,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const ratingTrend = ratedNotes.map((n) => ({
    date: n.localDate,
    label: formatShortDate(n.localDate),
    rating: n.dayRating!,
  }));

  const inspectNotes = notesInRange
    .slice()
    .sort((a, b) => b.localDate.localeCompare(a.localDate))
    .slice(0, 40)
    .map((n) => ({
      id: n.id,
      localDate: n.localDate,
      lifecycleStatus: n.lifecycleStatus,
      dayRating: n.dayRating,
      mood: n.mood,
    }));

  const activeDaysInRange = activeDatesInRange.length;
  const consistencyRate =
    totalDays > 0 ? Math.round((activeDaysInRange / totalDays) * 100) : 0;

  return {
    activeDaysInRange,
    totalDaysInRange: totalDays,
    consistencyRate,
    consistencyComparison: computeKpiDelta(activeDaysInRange, prevActiveCount),
    currentStreak,
    longestStreakInRange,
    longestStreakAllTime,
    endNotes: {
      reviewedCount,
      draftOrInProgressCount,
      missingDaysCount,
      completionRate:
        totalDays > 0 ? Math.round((reviewedCount / totalDays) * 100) : 0,
      avgDayRating,
      ratedDaysCount: ratedNotes.length,
      moodDistribution,
      ratingTrend,
    },
    dailyHeatmap,
    weeklyConsistency,
    inspectNotes,
  };
}

function getLearningStartedDate(
  item: AnalyticsLearningItemRecord,
  timezone: string
): string | null {
  if (item.startDate) return item.startDate;
  if (item.status !== "pending") {
    return getLocalDateInTimezone(timezone, new Date(item.createdAt));
  }
  return null;
}

function getLearningCompletedDate(
  item: AnalyticsLearningItemRecord,
  timezone: string
): string | null {
  if (item.status !== "completed") return null;
  const ts = item.completedAt ?? item.updatedAt;
  return getLocalDateInTimezone(timezone, new Date(ts));
}

export function computeLearningAnalytics(
  dataset: AnalyticsSourceDataset,
  range: AnalyticsDateRange,
  timezone: string
): LearningAnalytics {
  const { from, to, prevFrom, prevTo } = range;

  const startedInRangeItems = dataset.learningItems.filter((item) =>
    isDateInRange(getLearningStartedDate(item, timezone), from, to)
  );
  const completedInRangeItems = dataset.learningItems.filter((item) =>
    isDateInRange(getLearningCompletedDate(item, timezone), from, to)
  );

  const prevStarted = dataset.learningItems.filter((item) =>
    isDateInRange(getLearningStartedDate(item, timezone), prevFrom, prevTo)
  ).length;
  const prevCompleted = dataset.learningItems.filter((item) =>
    isDateInRange(getLearningCompletedDate(item, timezone), prevFrom, prevTo)
  ).length;

  const totalItems = dataset.learningItems.length;
  const inProgressCount = dataset.learningItems.filter(
    (i) => i.status === "in_progress"
  ).length;
  const pendingCount = dataset.learningItems.filter(
    (i) => i.status === "pending"
  ).length;
  const onHoldCount = dataset.learningItems.filter(
    (i) => i.status === "on_hold"
  ).length;
  const totalCompletedAll = dataset.learningItems.filter(
    (i) => i.status === "completed"
  ).length;
  const overallCompletionRate =
    totalItems > 0 ? Math.round((totalCompletedAll / totalItems) * 100) : 0;

  const journalInRange = dataset.learningJournalEntries.filter((e) =>
    isDateInRange(e.entryDate, from, to)
  );
  const refsInRange = dataset.learningReferences.filter((r) =>
    isDateInRange(
      getLocalDateInTimezone(timezone, new Date(r.createdAt)),
      from,
      to
    )
  );

  const itemById = new Map(dataset.learningItems.map((i) => [i.id, i]));
  const domainById = new Map(dataset.domains.map((d) => [d.id, d]));

  // Domain progress
  const domainJournalCounts = new Map<string, number>();
  for (const j of journalInRange) {
    const item = itemById.get(j.learningItemId);
    const key = item?.domainId ?? "__uncategorized__";
    domainJournalCounts.set(key, (domainJournalCounts.get(key) ?? 0) + 1);
  }

  const domainProgress: DomainLearningProgressItem[] = dataset.domains
    .map((domain) => {
      const items = dataset.learningItems.filter(
        (i) => i.domainId === domain.id
      );
      const completed = items.filter((i) => i.status === "completed").length;
      return {
        domainId: domain.id,
        domainName: domain.name,
        total: items.length,
        completed,
        inProgress: items.filter((i) => i.status === "in_progress").length,
        pending: items.filter((i) => i.status === "pending").length,
        onHold: items.filter((i) => i.status === "on_hold").length,
        completionRate:
          items.length > 0 ? Math.round((completed / items.length) * 100) : 0,
        journalEntriesInRange: domainJournalCounts.get(domain.id) ?? 0,
      };
    })
    .filter((d) => d.total > 0 || d.journalEntriesInRange > 0)
    .sort((a, b) => b.total - a.total || b.completed - a.completed);

  const unassignedItems = dataset.learningItems.filter((i) => !i.domainId);
  if (unassignedItems.length > 0) {
    const completed = unassignedItems.filter(
      (i) => i.status === "completed"
    ).length;
    domainProgress.push({
      domainId: null,
      domainName: "Uncategorized",
      total: unassignedItems.length,
      completed,
      inProgress: unassignedItems.filter((i) => i.status === "in_progress")
        .length,
      pending: unassignedItems.filter((i) => i.status === "pending").length,
      onHold: unassignedItems.filter((i) => i.status === "on_hold").length,
      completionRate: Math.round((completed / unassignedItems.length) * 100),
      journalEntriesInRange: domainJournalCounts.get("__uncategorized__") ?? 0,
    });
  }

  // Activity over time
  const allDates = enumerateDatesInRange(from, to);
  const activityMap = new Map<
    string,
    {
      started: number;
      completed: number;
      journalEntries: number;
      referencesAdded: number;
    }
  >();
  for (const d of allDates) {
    activityMap.set(d, {
      started: 0,
      completed: 0,
      journalEntries: 0,
      referencesAdded: 0,
    });
  }

  const activeLearningDates = new Set<string>();

  for (const item of startedInRangeItems) {
    const d = getLearningStartedDate(item, timezone);
    if (d && activityMap.has(d)) {
      activityMap.get(d)!.started += 1;
      activeLearningDates.add(d);
    }
  }
  for (const item of completedInRangeItems) {
    const d = getLearningCompletedDate(item, timezone);
    if (d && activityMap.has(d)) {
      activityMap.get(d)!.completed += 1;
      activeLearningDates.add(d);
    }
  }
  for (const j of journalInRange) {
    if (activityMap.has(j.entryDate)) {
      activityMap.get(j.entryDate)!.journalEntries += 1;
      activeLearningDates.add(j.entryDate);
    }
  }
  for (const r of refsInRange) {
    const d = getLocalDateInTimezone(timezone, new Date(r.createdAt));
    if (activityMap.has(d)) {
      activityMap.get(d)!.referencesAdded += 1;
      activeLearningDates.add(d);
    }
  }

  const activityOverTime: LearningActivityPoint[] = allDates.map((date) => ({
    date,
    label: formatShortDate(date),
    ...(activityMap.get(date) ?? {
      started: 0,
      completed: 0,
      journalEntries: 0,
      referencesAdded: 0,
    }),
  }));

  // Most active categories
  const catJournalMap = new Map<string, number>();
  for (const j of journalInRange) {
    const item = itemById.get(j.learningItemId);
    if (item?.categoryId) {
      catJournalMap.set(
        item.categoryId,
        (catJournalMap.get(item.categoryId) ?? 0) + 1
      );
    }
  }
  const catRefMap = new Map<string, number>();
  for (const r of refsInRange) {
    const item = itemById.get(r.learningItemId);
    if (item?.categoryId) {
      catRefMap.set(item.categoryId, (catRefMap.get(item.categoryId) ?? 0) + 1);
    }
  }

  const topCategories: CategoryLearningActivityItem[] = dataset.categories
    .map((cat) => {
      const items = dataset.learningItems.filter(
        (i) => i.categoryId === cat.id
      );
      const completedCount = items.filter(
        (i) => i.status === "completed"
      ).length;
      const journalEntriesInRange = catJournalMap.get(cat.id) ?? 0;
      const referencesInRange = catRefMap.get(cat.id) ?? 0;
      const activeItemsInRange = items.filter(
        (i) =>
          i.status === "in_progress" ||
          isDateInRange(getLearningStartedDate(i, timezone), from, to) ||
          isDateInRange(getLearningCompletedDate(i, timezone), from, to)
      ).length;
      const activityScore =
        activeItemsInRange + journalEntriesInRange * 2 + referencesInRange;
      return {
        categoryId: cat.id,
        categoryName: cat.name,
        domainName: domainById.get(cat.domainId)?.name ?? "General",
        itemsCount: items.length,
        completedCount,
        journalEntriesInRange,
        referencesInRange,
        activityScore,
      };
    })
    .filter((c) => c.itemsCount > 0 || c.activityScore > 0)
    .sort((a, b) => b.activityScore - a.activityScore || b.itemsCount - a.itemsCount)
    .slice(0, 8);

  // Reference types breakdown
  const refTypeCounts = new Map<string, number>();
  for (const r of refsInRange) {
    refTypeCounts.set(
      r.referenceType,
      (refTypeCounts.get(r.referenceType) ?? 0) + 1
    );
  }
  const referenceTypes = Array.from(refTypeCounts.entries())
    .map(([type, count]) => ({
      type,
      label: REFERENCE_TYPE_LABELS[type] ?? type,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const inspectItems = dataset.learningItems
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 40)
    .map((i) => ({
      id: i.id,
      title: i.title,
      domainName: i.domainId
        ? (domainById.get(i.domainId)?.name ?? "Uncategorized")
        : "Uncategorized",
      status: i.status,
      priority: i.priority,
      startDate: i.startDate,
      completedAt: i.completedAt,
    }));

  return {
    totalItems,
    startedInRange: startedInRangeItems.length,
    completedInRange: completedInRangeItems.length,
    startedComparison: computeKpiDelta(startedInRangeItems.length, prevStarted),
    completedComparison: computeKpiDelta(
      completedInRangeItems.length,
      prevCompleted
    ),
    inProgressCount,
    pendingCount,
    onHoldCount,
    overallCompletionRate,
    journalEntriesInRange: journalInRange.length,
    referencesInRange: refsInRange.length,
    activeLearningDaysInRange: activeLearningDates.size,
    domainProgress,
    activityOverTime,
    topCategories,
    referenceTypes,
    inspectItems,
  };
}

export function computePersonalGrowthAnalytics(
  dataset: AnalyticsSourceDataset,
  range: AnalyticsDateRange,
  todayDate: string,
  timezone: string
): PersonalGrowthAnalytics {
  const { from, to } = range;
  const domainById = new Map(dataset.domains.map((d) => [d.id, d.name]));

  const milestoneItems: MilestoneAnalyticsItem[] = dataset.milestones.map(
    (m) => {
      const taskLinks = dataset.milestoneTaskLinks.filter(
        (l) =>
          l.milestoneId === m.id &&
          !l.taskArchivedAt &&
          l.taskStatus !== "cancelled"
      );
      const learningLinks = dataset.milestoneLearningLinks.filter(
        (l) => l.milestoneId === m.id && !l.learningArchivedAt
      );

      const totalObjectives = taskLinks.length + learningLinks.length;
      const completedObjectives =
        taskLinks.filter((t) => t.taskStatus === "completed").length +
        learningLinks.filter((l) => l.learningStatus === "completed").length;

      const completionPercentage =
        totalObjectives > 0
          ? Math.round((completedObjectives / totalObjectives) * 100)
          : m.status === "completed"
            ? 100
            : 0;

      const daysRemaining = m.targetDate
        ? differenceInCalendarDays(parseISO(m.targetDate), parseISO(todayDate))
        : null;
      const isTerminal =
        m.status === "completed" || m.status === "cancelled";
      const isOverdue =
        !isTerminal && daysRemaining !== null && daysRemaining < 0;

      return {
        id: m.id,
        title: m.title,
        status: m.status,
        priority: m.priority,
        domainName: m.domainId ? (domainById.get(m.domainId) ?? null) : null,
        startDate: m.startDate,
        targetDate: m.targetDate,
        completedAt: m.completedAt,
        totalObjectives,
        completedObjectives,
        completionPercentage,
        daysRemaining,
        isOverdue,
      };
    }
  );

  const totalMilestones = milestoneItems.length;
  const completedCount = milestoneItems.filter(
    (m) => m.status === "completed"
  ).length;
  const notStartedCount = milestoneItems.filter(
    (m) => m.status === "not_started"
  ).length;
  const inProgressCount = milestoneItems.filter(
    (m) => m.status === "in_progress"
  ).length;
  const onHoldCount = milestoneItems.filter(
    (m) => m.status === "on_hold"
  ).length;
  const cancelledCount = milestoneItems.filter(
    (m) => m.status === "cancelled"
  ).length;
  const activeCount = notStartedCount + inProgressCount + onHoldCount;
  const overdueCount = milestoneItems.filter((m) => m.isOverdue).length;

  const completedInRange = milestoneItems.filter(
    (m) =>
      m.status === "completed" &&
      m.completedAt &&
      isDateInRange(
        getLocalDateInTimezone(timezone, new Date(m.completedAt)),
        from,
        to
      )
  ).length;

  const activeForAvg = milestoneItems.filter((m) => m.status !== "cancelled");
  const averageProgress =
    activeForAvg.length > 0
      ? Math.round(
          activeForAvg.reduce((sum, m) => sum + m.completionPercentage, 0) /
            activeForAvg.length
        )
      : 0;

  const milestoneStatusDefs = [
    { key: "completed", label: "Completed", count: completedCount },
    { key: "in_progress", label: "In Progress", count: inProgressCount },
    { key: "not_started", label: "Not Started", count: notStartedCount },
    { key: "on_hold", label: "On Hold", count: onHoldCount },
    { key: "cancelled", label: "Cancelled", count: cancelledCount },
  ];

  const statusBreakdown: StatusBreakdownItem[] = milestoneStatusDefs
    .filter((s) => s.count > 0)
    .map((s) => ({
      ...s,
      percentage:
        totalMilestones > 0 ? Math.round((s.count / totalMilestones) * 100) : 0,
    }));

  // Aim of the Year goals
  const targetYear = Number.parseInt(to.slice(0, 4), 10);
  const yearGoals = dataset.yearGoals.filter((g) => g.year === targetYear);
  const goalItems = yearGoals.map((g) => ({
    id: g.id,
    title: g.title,
    pillar: g.pillar,
    tier: g.tier,
    quarter: g.quarter,
    currentValue: g.currentValue,
    targetValue: g.targetValue,
    unit: g.unit,
    momentum: g.momentum,
    progressPercent:
      g.targetValue > 0
        ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100))
        : 0,
  }));

  const achievedCount = goalItems.filter(
    (g) => g.momentum === "achieved" || g.progressPercent >= 100
  ).length;
  const onTrackCount = goalItems.filter((g) => g.momentum === "on_track").length;
  const needsPushCount = goalItems.filter(
    (g) => g.momentum === "needs_push"
  ).length;
  const atRiskCount = goalItems.filter((g) => g.momentum === "at_risk").length;
  const avgGoalProgress =
    goalItems.length > 0
      ? Math.round(
          goalItems.reduce((sum, g) => sum + g.progressPercent, 0) /
            goalItems.length
        )
      : 0;

  const byTier = (
    [
      { tier: "moonshot", label: "Moonshots" },
      { tier: "target", label: "Core Targets" },
      { tier: "agenda", label: "Agendas" },
    ] as const
  ).map(({ tier, label }) => {
    const items = goalItems.filter((g) => g.tier === tier);
    const avg =
      items.length > 0
        ? Math.round(
            items.reduce((sum, g) => sum + g.progressPercent, 0) / items.length
          )
        : 0;
    return { tier, label, count: items.length, averageProgress: avg };
  });

  const pillars = dataset.yearPillars.map((p) => ({
    pillar: p.pillar,
    shortName: PILLAR_SHORT_NAMES[p.pillar] ?? p.pillar,
    currentScore: p.currentScore,
    targetScore: p.targetScore,
    gap: Math.max(0, p.targetScore - p.currentScore),
  }));

  return {
    milestones: {
      total: totalMilestones,
      activeCount,
      completedCount,
      completedInRange,
      notStartedCount,
      inProgressCount,
      onHoldCount,
      cancelledCount,
      overdueCount,
      averageProgress,
      statusBreakdown,
      items: milestoneItems,
    },
    goals: {
      year: targetYear,
      total: goalItems.length,
      achievedCount,
      onTrackCount,
      needsPushCount,
      atRiskCount,
      averageProgress: avgGoalProgress,
      byTier,
      items: goalItems,
    },
    pillars,
  };
}

export function computeAnalyticsDashboard(
  dataset: AnalyticsSourceDataset,
  range: AnalyticsDateRange,
  todayDate: string,
  timezone: string,
  persistenceReady = true
): AnalyticsDashboardPayload {
  return {
    persistenceReady,
    timezone,
    todayDate,
    dateRange: range,
    productivity: computeProductivityAnalytics(dataset, range, timezone),
    consistency: computeConsistencyAnalytics(
      dataset,
      range,
      todayDate,
      timezone
    ),
    learning: computeLearningAnalytics(dataset, range, timezone),
    personalGrowth: computePersonalGrowthAnalytics(
      dataset,
      range,
      todayDate,
      timezone
    ),
  };
}
