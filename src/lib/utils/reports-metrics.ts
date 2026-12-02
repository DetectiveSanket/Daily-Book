import { format, parseISO } from "date-fns";
import { getLocalDateInTimezone } from "./date";
import { enumerateReportDates } from "./reports-date";
import type { DailyNoteMood } from "@/types/end-note";
import type {
  ReportDailyNoteSummary,
  ReportDailyTrendPoint,
  ReportDomainBreakdownItem,
  ReportInboxItem,
  ReportJournalEntry,
  ReportLearningItem,
  ReportMilestoneItem,
  ReportMoodDistributionItem,
  ReportNoteHighlightItem,
  ReportPeriodInfo,
  ReportPostponedItem,
  ReportReferenceItem,
  ReportsPayload,
  ReportsSourceDataset,
  ReportTaskItem,
  ReportTomorrowsTask,
  ReportWeeklyTrendPoint,
} from "@/types/reports";

const MOOD_LABELS: Record<DailyNoteMood, string> = {
  energized: "Energized",
  focused: "Focused",
  calm: "Calm",
  neutral: "Neutral",
  tired: "Tired",
  stressed: "Stressed",
  low: "Low",
};

function isDateInRange(
  dateStr: string | null | undefined,
  from: string,
  to: string
): boolean {
  if (!dateStr) return false;
  return dateStr >= from && dateStr <= to;
}

function toLocalDate(
  timestamp: string | null | undefined,
  timezone: string
): string | null {
  if (!timestamp) return null;
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalDateInTimezone(timezone, parsed);
}

/**
 * Deduplicates tasks and daily activities in a period so a task that was
 * postponed or carried forward across multiple days is only counted once.
 */
function buildDeduplicatedPeriodTasks(
  dataset: ReportsSourceDataset,
  from: string,
  to: string,
  timezone: string
): ReportTaskItem[] {
  const taskById = new Map(dataset.tasks.map((t) => [t.id, t]));
  const itemsByCanonicalKey = new Map<string, ReportTaskItem>();

  // 1. Collect daily_activities scheduled in [from, to]
  //    Sort ascending by scheduledDate so later carried-forward rows overwrite earlier ones
  //    with the most recent status for that canonical task within the period.
  const periodActivities = dataset.dailyActivities
    .filter((a) => isDateInRange(a.scheduledDate, from, to))
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  for (const act of periodActivities) {
    const key = act.taskId ? `task:${act.taskId}` : `act:${act.id}`;
    const linkedTask = act.taskId ? taskById.get(act.taskId) : undefined;
    const completedDate =
      act.status === "completed"
        ? toLocalDate(act.completedAt, timezone) ?? act.scheduledDate
        : null;

    const existing = itemsByCanonicalKey.get(key);
    itemsByCanonicalKey.set(key, {
      id: act.id,
      taskId: act.taskId,
      title: act.title || linkedTask?.title || "Untitled task",
      status: act.status,
      priority: act.priority,
      activityKind: existing?.activityKind === "planned" ? "planned" : act.activityKind,
      isFocus: Boolean(existing?.isFocus || act.isFocus),
      scheduledDate: act.scheduledDate,
      originalScheduledDate:
        linkedTask?.originalScheduledDate ?? existing?.originalScheduledDate ?? act.scheduledDate,
      completedDate,
      postponementCount: linkedTask?.postponementCount ?? 0,
      notes: act.notes || existing?.notes || "",
    });
  }

  // 2. Include canonical tasks whose currentScheduledDate or completedDate falls in [from, to]
  //    if they weren't already represented by a daily_activity in the period.
  for (const task of dataset.tasks) {
    const key = `task:${task.id}`;
    const completedDate =
      task.status === "completed"
        ? toLocalDate(task.completedAt, timezone) ?? task.currentScheduledDate
        : null;

    const inPeriod =
      isDateInRange(task.currentScheduledDate, from, to) ||
      isDateInRange(completedDate, from, to);

    if (!inPeriod) continue;

    const existing = itemsByCanonicalKey.get(key);
    if (!existing) {
      itemsByCanonicalKey.set(key, {
        id: task.id,
        taskId: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority,
        activityKind: task.source === "unplanned" ? "unplanned" : "planned",
        isFocus: false,
        scheduledDate: task.currentScheduledDate,
        originalScheduledDate: task.originalScheduledDate,
        completedDate,
        postponementCount: task.postponementCount,
        notes: "",
      });
    } else if (task.status === "completed" && existing.status !== "completed") {
      // Canonical task completed within period overrides stale activity status
      itemsByCanonicalKey.set(key, {
        ...existing,
        status: "completed",
        completedDate,
      });
    }
  }

  const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  return Array.from(itemsByCanonicalKey.values()).sort((a, b) => {
    if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
    const pDiff = (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
    if (pDiff !== 0) return pDiff;
    return b.scheduledDate.localeCompare(a.scheduledDate);
  });
}

function buildPostponedItems(
  dataset: ReportsSourceDataset,
  periodTasks: ReportTaskItem[],
  from: string,
  to: string,
  timezone: string
): ReportPostponedItem[] {
  const taskById = new Map(dataset.tasks.map((t) => [t.id, t]));
  const historyByTaskId = new Map<
    string,
    ReportsSourceDataset["taskHistory"]
  >();

  for (const h of dataset.taskHistory) {
    if (h.eventType !== "postponed") continue;
    const hDate = toLocalDate(h.createdAt, timezone);
    if (
      isDateInRange(hDate, from, to) ||
      isDateInRange(h.fromDate, from, to)
    ) {
      const list = historyByTaskId.get(h.taskId) ?? [];
      list.push(h);
      historyByTaskId.set(h.taskId, list);
    }
  }

  const postponedByKey = new Map<string, ReportPostponedItem>();

  for (const item of periodTasks) {
    const taskHistoryList = item.taskId ? historyByTaskId.get(item.taskId) : undefined;
    const isPostponedInPeriod =
      item.status === "postponed" ||
      (taskHistoryList && taskHistoryList.length > 0);

    if (!isPostponedInPeriod) continue;

    const latestHistory = taskHistoryList?.[0];
    const key = item.taskId ? `task:${item.taskId}` : `act:${item.id}`;
    postponedByKey.set(key, {
      id: item.id,
      taskId: item.taskId,
      title: item.title,
      priority: item.priority,
      scheduledDate: item.scheduledDate,
      originalScheduledDate: item.originalScheduledDate,
      postponementCount: item.postponementCount,
      currentStatus: item.status,
      latestReason: latestHistory?.reason ?? null,
      movedToDate: latestHistory?.toDate ?? null,
    });
  }

  // Also include tasks that had a postponement event in task_history during [from, to]
  // even if their currentScheduledDate moved outside [from, to].
  for (const [taskId, events] of historyByTaskId.entries()) {
    const key = `task:${taskId}`;
    if (postponedByKey.has(key)) continue;
    const task = taskById.get(taskId);
    if (!task) continue;
    const latest = events[0];
    postponedByKey.set(key, {
      id: task.id,
      taskId: task.id,
      title: task.title,
      priority: task.priority,
      scheduledDate: task.currentScheduledDate,
      originalScheduledDate: task.originalScheduledDate,
      postponementCount: task.postponementCount,
      currentStatus: task.status,
      latestReason: latest?.reason ?? null,
      movedToDate: latest?.toDate ?? null,
    });
  }

  return Array.from(postponedByKey.values()).sort(
    (a, b) => b.postponementCount - a.postponementCount
  );
}

export function computeReportsPayload(
  dataset: ReportsSourceDataset,
  period: ReportPeriodInfo,
  todayDate: string,
  timezone: string,
  persistenceReady: boolean
): ReportsPayload {
  const { from, to } = period;
  const domainNameById = new Map(dataset.domains.map((d) => [d.id, d.name]));
  const categoryNameById = new Map(dataset.categories.map((c) => [c.id, c.name]));
  const learningItemById = new Map(dataset.learningItems.map((l) => [l.id, l]));

  // 1. Tasks & Activities (deduplicated)
  const periodTasks = buildDeduplicatedPeriodTasks(dataset, from, to, timezone);
  const plannedActivities = periodTasks.filter((t) => t.activityKind === "planned");
  const unplannedActivities = periodTasks.filter((t) => t.activityKind === "unplanned");
  const completedActivities = periodTasks.filter((t) => t.status === "completed");
  const pendingActivities = periodTasks.filter(
    (t) => t.status === "pending" || t.status === "in_progress" || t.status === "blocked"
  );
  const postponedActivities = buildPostponedItems(
    dataset,
    periodTasks,
    from,
    to,
    timezone
  );

  const focusTasks = periodTasks.filter((t) => t.isFocus);
  const focusTasksCompleted = focusTasks.filter((t) => t.status === "completed").length;

  const totalTasks = periodTasks.length;
  const completedCount = completedActivities.length;
  const completionRate =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  // 2. Daily Notes in period
  const periodNotes = dataset.dailyNotes
    .filter((n) => isDateInRange(n.localDate, from, to))
    .sort((a, b) => a.localDate.localeCompare(b.localDate));

  const noteByDate = new Map<string, ReportDailyNoteSummary>(
    periodNotes.map((n) => [n.localDate, n])
  );

  const dailyNote: ReportDailyNoteSummary | null =
    period.type === "daily" ? (noteByDate.get(from) ?? null) : null;

  const ratedNotes = periodNotes.filter((n) => n.dayRating !== null);
  const averageDayRating =
    ratedNotes.length > 0
      ? Number(
          (
            ratedNotes.reduce((sum, n) => sum + (n.dayRating ?? 0), 0) /
            ratedNotes.length
          ).toFixed(1)
        )
      : null;

  const reviewedNotesCount = periodNotes.filter(
    (n) => n.lifecycleStatus === "reviewed"
  ).length;

  const moodCounts = new Map<DailyNoteMood, number>();
  for (const n of periodNotes) {
    if (n.mood) {
      moodCounts.set(n.mood, (moodCounts.get(n.mood) ?? 0) + 1);
    }
  }
  const moodDistribution: ReportMoodDistributionItem[] = Array.from(
    moodCounts.entries()
  )
    .map(([mood, count]) => ({
      mood,
      label: MOOD_LABELS[mood] ?? mood,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const noteHighlights: ReportNoteHighlightItem[] = periodNotes
    .map((n) => {
      const highlights = [n.accomplishmentsNote, n.wentWellNote]
        .map((s) => s.trim())
        .filter(Boolean);
      const challenges = [n.challengesNote, n.pendingNote]
        .map((s) => s.trim())
        .filter(Boolean);
      const learningNotes = [n.learningNote].map((s) => s.trim()).filter(Boolean);
      return {
        localDate: n.localDate,
        dayRating: n.dayRating,
        mood: n.mood,
        highlights,
        challenges,
        learningNotes,
      };
    })
    .filter(
      (item) =>
        item.highlights.length > 0 ||
        item.challenges.length > 0 ||
        item.learningNotes.length > 0
    );

  // 3. Learning Progress in period
  const completedLearningItems: ReportLearningItem[] = [];
  const activeLearningItems: ReportLearningItem[] = [];

  for (const item of dataset.learningItems) {
    const completedDate =
      item.status === "completed" ? toLocalDate(item.completedAt, timezone) : null;
    const mapped: ReportLearningItem = {
      id: item.id,
      title: item.title,
      status: item.status,
      priority: item.priority,
      domainName: item.domainId ? (domainNameById.get(item.domainId) ?? null) : null,
      categoryName: item.categoryId
        ? (categoryNameById.get(item.categoryId) ?? null)
        : null,
      startDate: item.startDate,
      targetDate: item.targetDate,
      completedDate,
    };

    if (item.status === "completed" && isDateInRange(completedDate, from, to)) {
      completedLearningItems.push(mapped);
    } else if (item.status === "in_progress") {
      activeLearningItems.push(mapped);
    }
  }

  const journalEntries: ReportJournalEntry[] = dataset.learningJournalEntries
    .filter((j) => {
      const d = j.entryDate || toLocalDate(j.createdAt, timezone);
      return isDateInRange(d, from, to);
    })
    .map((j) => {
      const parent = learningItemById.get(j.learningItemId);
      return {
        id: j.id,
        learningItemId: j.learningItemId,
        learningItemTitle: parent?.title ?? "Learning Item",
        domainName:
          parent?.domainId ? (domainNameById.get(parent.domainId) ?? null) : null,
        entryDate: j.entryDate,
        title: j.title,
        whatLearned: j.whatLearned,
        keyConcepts: j.keyConcepts,
        difficulties: j.difficulties,
      };
    })
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate));

  const referencesAdded: ReportReferenceItem[] = dataset.learningReferences
    .filter((r) => isDateInRange(toLocalDate(r.createdAt, timezone), from, to))
    .map((r) => {
      const parent = learningItemById.get(r.learningItemId);
      return {
        id: r.id,
        learningItemId: r.learningItemId,
        learningItemTitle: parent?.title ?? "Learning Item",
        title: r.title,
        referenceType: r.referenceType,
        url: r.url,
        createdDate: toLocalDate(r.createdAt, timezone) ?? from,
      };
    });

  // Domain breakdown
  const domainStatsMap = new Map<string, ReportDomainBreakdownItem>();
  const ensureDomain = (name: string): ReportDomainBreakdownItem => {
    const existing = domainStatsMap.get(name);
    if (existing) return existing;
    const fresh: ReportDomainBreakdownItem = {
      domainName: name,
      totalItems: 0,
      completedItems: 0,
      inProgressItems: 0,
      journalCount: 0,
      referenceCount: 0,
    };
    domainStatsMap.set(name, fresh);
    return fresh;
  };

  for (const item of completedLearningItems) {
    const stat = ensureDomain(item.domainName ?? "General");
    stat.totalItems += 1;
    stat.completedItems += 1;
  }
  for (const item of activeLearningItems) {
    const stat = ensureDomain(item.domainName ?? "General");
    stat.totalItems += 1;
    stat.inProgressItems += 1;
  }
  for (const j of journalEntries) {
    const stat = ensureDomain(j.domainName ?? "General");
    stat.journalCount += 1;
  }
  for (const r of referencesAdded) {
    const parent = learningItemById.get(r.learningItemId);
    const domainName = parent?.domainId
      ? (domainNameById.get(parent.domainId) ?? "General")
      : "General";
    const stat = ensureDomain(domainName);
    stat.referenceCount += 1;
  }

  const domainBreakdown = Array.from(domainStatsMap.values()).sort(
    (a, b) =>
      b.completedItems +
      b.journalCount -
      (a.completedItems + a.journalCount)
  );

  // 4. Milestones Progress
  const milestoneTaskCounts = new Map<string, { total: number; completed: number }>();
  for (const link of dataset.milestoneTaskLinks) {
    if (link.taskArchivedAt) continue;
    const curr = milestoneTaskCounts.get(link.milestoneId) ?? { total: 0, completed: 0 };
    curr.total += 1;
    if (link.taskStatus === "completed") curr.completed += 1;
    milestoneTaskCounts.set(link.milestoneId, curr);
  }

  const milestoneLearningCounts = new Map<string, { total: number; completed: number }>();
  for (const link of dataset.milestoneLearningLinks) {
    if (link.learningArchivedAt) continue;
    const curr = milestoneLearningCounts.get(link.milestoneId) ?? {
      total: 0,
      completed: 0,
    };
    curr.total += 1;
    if (link.learningStatus === "completed") curr.completed += 1;
    milestoneLearningCounts.set(link.milestoneId, curr);
  }

  const completedInPeriod: ReportMilestoneItem[] = [];
  const activeMilestones: ReportMilestoneItem[] = [];

  for (const m of dataset.milestones) {
    const completedDate =
      m.status === "completed" ? toLocalDate(m.completedAt, timezone) : null;
    const taskCounts = milestoneTaskCounts.get(m.id) ?? { total: 0, completed: 0 };
    const learnCounts = milestoneLearningCounts.get(m.id) ?? { total: 0, completed: 0 };
    const totalLinked = taskCounts.total + learnCounts.total;
    const completedLinked = taskCounts.completed + learnCounts.completed;
    const completionPercentage =
      m.status === "completed"
        ? 100
        : totalLinked > 0
          ? Math.round((completedLinked / totalLinked) * 100)
          : 0;

    const isOverdue = Boolean(
      m.targetDate &&
        m.targetDate < todayDate &&
        m.status !== "completed" &&
        m.status !== "cancelled"
    );

    const mapped: ReportMilestoneItem = {
      id: m.id,
      title: m.title,
      status: m.status,
      priority: m.priority,
      targetDate: m.targetDate,
      completedDate,
      progressNote: m.progressNote,
      totalTasks: taskCounts.total,
      completedTasks: taskCounts.completed,
      totalLearning: learnCounts.total,
      completedLearning: learnCounts.completed,
      completionPercentage,
      isOverdue,
    };

    if (m.status === "completed" && isDateInRange(completedDate, from, to)) {
      completedInPeriod.push(mapped);
    } else if (m.status === "in_progress" || m.status === "not_started") {
      activeMilestones.push(mapped);
    }
  }

  // 5. Daily Trend & Consistency across [from, to]
  const dates = enumerateReportDates(from, to);
  const learningCountByDate = new Map<string, number>();
  for (const j of journalEntries) {
    learningCountByDate.set(
      j.entryDate,
      (learningCountByDate.get(j.entryDate) ?? 0) + 1
    );
  }
  for (const item of completedLearningItems) {
    if (item.completedDate) {
      learningCountByDate.set(
        item.completedDate,
        (learningCountByDate.get(item.completedDate) ?? 0) + 1
      );
    }
  }

  const dailyTrend: ReportDailyTrendPoint[] = dates.map((dateStr) => {
    const dayActs = dataset.dailyActivities.filter((a) => a.scheduledDate === dateStr);
    const seenKeys = new Set<string>();
    let planned = 0;
    let completed = 0;
    let pending = 0;
    let postponed = 0;
    let unplanned = 0;

    for (const a of dayActs) {
      const k = a.taskId ? `task:${a.taskId}` : `act:${a.id}`;
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);
      if (a.activityKind === "planned") planned += 1;
      else unplanned += 1;

      if (a.status === "completed") completed += 1;
      else if (a.status === "postponed") postponed += 1;
      else if (a.status === "pending" || a.status === "in_progress" || a.status === "blocked") {
        pending += 1;
      }
    }

    const note = noteByDate.get(dateStr);
    const learningCount = learningCountByDate.get(dateStr) ?? 0;
    const hasActivity =
      completed > 0 ||
      Boolean(note && (note.lifecycleStatus === "reviewed" || note.overallSummary.trim())) ||
      learningCount > 0;

    const parsed = parseISO(dateStr);
    return {
      date: dateStr,
      label: format(parsed, "EEE, MMM d"),
      shortLabel:
        period.type === "weekly" ? format(parsed, "EEE") : format(parsed, "MMM d"),
      planned,
      completed,
      pending,
      postponed,
      unplanned,
      dayRating: note?.dayRating ?? null,
      mood: note?.mood ?? null,
      learningCount,
      hasActivity,
    };
  });

  const activeDays = dailyTrend.filter(
    (d) => d.date <= todayDate && d.hasActivity
  ).length;
  const consistencyRate =
    period.elapsedDays > 0
      ? Math.min(100, Math.round((activeDays / period.elapsedDays) * 100))
      : 0;

  // Weekly Trend (for Monthly Report)
  const weeklyTrend: ReportWeeklyTrendPoint[] = [];
  if (period.type === "monthly") {
    for (let i = 0; i < dailyTrend.length; i += 7) {
      const slice = dailyTrend.slice(i, i + 7);
      if (slice.length === 0) continue;
      const wFrom = slice[0].date;
      const wTo = slice[slice.length - 1].date;
      const wTasks = buildDeduplicatedPeriodTasks(dataset, wFrom, wTo, timezone);
      const wCompleted = wTasks.filter((t) => t.status === "completed").length;
      const wPlanned = wTasks.length;
      weeklyTrend.push({
        weekLabel: `Week ${Math.floor(i / 7) + 1}`,
        from: wFrom,
        to: wTo,
        planned: wPlanned,
        completed: wCompleted,
        completionRate:
          wPlanned > 0 ? Math.round((wCompleted / wPlanned) * 100) : 0,
        activeDays: slice.filter((d) => d.hasActivity).length,
        learningCount: slice.reduce((acc, d) => acc + d.learningCount, 0),
      });
    }
  }

  // 6. Inbox activity in period
  const capturedInPeriod: ReportInboxItem[] = [];
  const processedInPeriod: ReportInboxItem[] = [];
  let unprocessedBacklogCount = 0;

  for (const item of dataset.inboxItems) {
    if (item.status === "new") unprocessedBacklogCount += 1;

    const createdDate = toLocalDate(item.createdAt, timezone) ?? "";
    const processedDate = toLocalDate(item.processedAt, timezone);

    const mapped: ReportInboxItem = {
      id: item.id,
      title: item.title,
      suggestedType: item.suggestedType,
      status: item.status,
      convertedRecordType: item.convertedRecordType,
      priority: item.priority,
      createdDate,
      processedDate,
    };

    if (isDateInRange(createdDate, from, to)) {
      capturedInPeriod.push(mapped);
    }
    if (item.status === "processed" && isDateInRange(processedDate, from, to)) {
      processedInPeriod.push(mapped);
    }
  }

  // 7. Tomorrow's Focus / Upcoming Tasks (the day immediately following period.to)
  const nextDateObj = new Date(parseISO(to).getTime() + 86_400_000);
  const nextDate = format(nextDateObj, "yyyy-MM-dd");
  const nextDayNote = dataset.dailyNotes.find((n) => n.localDate === nextDate);
  const nextDayActs = dataset.dailyActivities.filter(
    (a) => a.scheduledDate === nextDate && a.status !== "cancelled"
  );

  const tomorrowsFocus: ReportTomorrowsTask[] = [];
  const tomorrowsOtherTasks: ReportTomorrowsTask[] = [];
  for (const a of nextDayActs) {
    const mapped: ReportTomorrowsTask = {
      id: a.id,
      title: a.title,
      priority: a.priority,
      status: a.status,
      isFocus: a.isFocus,
      scheduledDate: a.scheduledDate,
      notes: a.notes,
    };
    if (a.isFocus) tomorrowsFocus.push(mapped);
    else tomorrowsOtherTasks.push(mapped);
  }

  // 8. Achievements & Areas for Improvement (strictly derived from real records)
  const achievements: string[] = [];
  if (completedCount > 0) {
    achievements.push(
      `Completed ${completedCount} of ${totalTasks} tasks (${completionRate}% completion rate).`
    );
  }
  if (focusTasksCompleted > 0) {
    achievements.push(
      `Finished ${focusTasksCompleted} of ${focusTasks.length} high-focus priority ${focusTasks.length === 1 ? "task" : "tasks"}.`
    );
  }
  if (completedInPeriod.length > 0) {
    achievements.push(
      `Completed ${completedInPeriod.length} ${completedInPeriod.length === 1 ? "milestone" : "milestones"}: ${completedInPeriod
        .slice(0, 3)
        .map((m) => m.title)
        .join(", ")}.`
    );
  }
  if (completedLearningItems.length > 0 || journalEntries.length > 0) {
    achievements.push(
      `Logged ${journalEntries.length} learning ${journalEntries.length === 1 ? "entry" : "entries"} and completed ${completedLearningItems.length} learning ${completedLearningItems.length === 1 ? "topic" : "topics"}.`
    );
  }
  if (period.type !== "daily" && activeDays > 0) {
    achievements.push(
      `Maintained activity on ${activeDays} of ${period.elapsedDays} elapsed ${period.elapsedDays === 1 ? "day" : "days"} (${consistencyRate}% consistency).`
    );
  }

  const areasForImprovement: string[] = [];
  if (postponedActivities.length > 0) {
    const topPostponed = postponedActivities[0];
    areasForImprovement.push(
      `${postponedActivities.length} ${postponedActivities.length === 1 ? "task was" : "tasks were"} postponed (most repeated: "${topPostponed.title}" — ${topPostponed.postponementCount}x).`
    );
  }
  if (pendingActivities.length > 0) {
    areasForImprovement.push(
      `${pendingActivities.length} ${pendingActivities.length === 1 ? "task remains" : "tasks remain"} pending or in progress.`
    );
  }
  if (period.type !== "daily" && period.elapsedDays > 0 && consistencyRate < 60) {
    areasForImprovement.push(
      `Consistency was ${consistencyRate}% (${activeDays}/${period.elapsedDays} active days) — aim for smaller daily check-ins.`
    );
  }
  if (unprocessedBacklogCount >= 5) {
    areasForImprovement.push(
      `${unprocessedBacklogCount} captured items are waiting in Inbox to be triaged.`
    );
  }
  if (activeMilestones.some((m) => m.isOverdue)) {
    const overdueCount = activeMilestones.filter((m) => m.isOverdue).length;
    areasForImprovement.push(
      `${overdueCount} active ${overdueCount === 1 ? "milestone is" : "milestones are"} past target date.`
    );
  }

  const reportYear = Number.parseInt(from.slice(0, 4), 10);
  const pinnedGoals = dataset.yearGoals.filter((g) => g.pinnedToToday);

  const hasAnyData =
    totalTasks > 0 ||
    periodNotes.length > 0 ||
    journalEntries.length > 0 ||
    completedLearningItems.length > 0 ||
    referencesAdded.length > 0 ||
    completedInPeriod.length > 0 ||
    capturedInPeriod.length > 0 ||
    processedInPeriod.length > 0;

  return {
    persistenceReady,
    timezone,
    todayDate,
    generatedAt: new Date().toISOString(),
    period,
    overview: {
      totalTasks,
      plannedTasks: plannedActivities.length,
      unplannedTasks: unplannedActivities.length,
      completedTasks: completedCount,
      pendingTasks: pendingActivities.length,
      postponedTasks: postponedActivities.length,
      focusTasksTotal: focusTasks.length,
      focusTasksCompleted,
      completionRate,
      activeDays,
      consistencyRate,
      reviewedNotesCount,
      averageDayRating,
      learningCompletedCount: completedLearningItems.length,
      learningActiveCount: activeLearningItems.length,
      journalEntriesCount: journalEntries.length,
      referencesAddedCount: referencesAdded.length,
      milestonesCompletedCount: completedInPeriod.length,
      milestonesActiveCount: activeMilestones.length,
      inboxCapturedCount: capturedInPeriod.length,
      inboxProcessedCount: processedInPeriod.length,
      inboxUnprocessedTotal: unprocessedBacklogCount,
    },
    hasAnyData,
    dailyNote,
    plannedActivities,
    completedActivities,
    unplannedActivities,
    pendingActivities,
    postponedActivities,
    dailyTrend,
    weeklyTrend,
    moodDistribution,
    noteHighlights,
    achievements,
    areasForImprovement,
    learning: {
      completedItems: completedLearningItems,
      activeItems: activeLearningItems,
      journalEntries,
      referencesAdded,
      domainBreakdown,
    },
    milestones: {
      completedInPeriod,
      activeMilestones,
    },
    inbox: {
      capturedInPeriod,
      processedInPeriod,
      unprocessedBacklogCount,
    },
    yearContext: {
      year: reportYear,
      wordOfYear: dataset.yearBlueprint?.wordOfYear ?? "",
      northStarMantra: dataset.yearBlueprint?.northStarMantra ?? "",
      pinnedGoals,
      goals: dataset.yearGoals,
    },
    upcoming: {
      nextDate,
      intentionNote:
        nextDayNote?.tomorrowNote || dailyNote?.tomorrowNote || "",
      tomorrowsFocus,
      tomorrowsOtherTasks,
    },
  };
}
