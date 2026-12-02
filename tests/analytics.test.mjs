import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const srcRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src"
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(srcRoot, specifier.slice(2));
      if (existsSync(`${target}.ts`)) {
        return nextResolve(pathToFileURL(`${target}.ts`).href, context);
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, `${specifier}.ts`);
      if (existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

import test from "node:test";
import assert from "node:assert/strict";

const {
  classifyTimePeriod,
  getLocalHourInTimezone,
  resolveAnalyticsDateRange,
} = await import("../src/lib/utils/analytics-date.ts");
const { computeAnalyticsDashboard } = await import(
  "../src/lib/utils/analytics-metrics.ts"
);
const { analyticsQuerySchema } = await import(
  "../src/lib/validations/analytics.ts"
);

test("resolveAnalyticsDateRange resolves all presets and previous comparison periods", () => {
  const today = "2026-12-02";

  const rToday = resolveAnalyticsDateRange("today", today);
  assert.equal(rToday.from, "2026-12-02");
  assert.equal(rToday.to, "2026-12-02");
  assert.equal(rToday.totalDays, 1);
  assert.equal(rToday.prevFrom, "2026-12-01");
  assert.equal(rToday.prevTo, "2026-12-01");

  const r7 = resolveAnalyticsDateRange("7d", today);
  assert.equal(r7.from, "2026-11-26");
  assert.equal(r7.to, "2026-12-02");
  assert.equal(r7.totalDays, 7);
  assert.equal(r7.prevFrom, "2026-11-19");
  assert.equal(r7.prevTo, "2026-11-25");

  const r30 = resolveAnalyticsDateRange("30d", today);
  assert.equal(r30.totalDays, 30);

  const r90 = resolveAnalyticsDateRange("90d", today);
  assert.equal(r90.totalDays, 90);

  const rYear = resolveAnalyticsDateRange("year", today);
  assert.equal(rYear.from, "2026-01-01");
  assert.equal(rYear.to, "2026-12-02");

  const rCustom = resolveAnalyticsDateRange(
    "custom",
    today,
    "2026-11-10",
    "2026-11-19"
  );
  assert.equal(rCustom.preset, "custom");
  assert.equal(rCustom.totalDays, 10);
  assert.equal(rCustom.prevFrom, "2026-10-31");
  assert.equal(rCustom.prevTo, "2026-11-09");
});

test("analyticsQuerySchema validates presets and custom date bounds", () => {
  assert.equal(
    analyticsQuerySchema.safeParse({ preset: "30d" }).success,
    true
  );
  assert.equal(
    analyticsQuerySchema.safeParse({
      preset: "custom",
      from: "2026-11-01",
      to: "2026-11-15",
    }).success,
    true
  );
  // Missing dates for custom
  assert.equal(
    analyticsQuerySchema.safeParse({ preset: "custom" }).success,
    false
  );
  // Reversed dates
  assert.equal(
    analyticsQuerySchema.safeParse({
      preset: "custom",
      from: "2026-11-20",
      to: "2026-11-10",
    }).success,
    false
  );
});

test("timezone hour extraction and time period classification work across timezones", () => {
  // 2026-12-02T04:00:00Z is 09:30 in Asia/Kolkata (Morning)
  const istHour = getLocalHourInTimezone(
    "Asia/Kolkata",
    "2026-12-02T04:00:00.000Z"
  );
  assert.equal(istHour, 9);
  assert.equal(classifyTimePeriod(istHour), "Morning");

  // Same UTC instant is 23:00 on Dec 1 in America/New_York (Night)
  const nyHour = getLocalHourInTimezone(
    "America/New_York",
    "2026-12-02T04:00:00.000Z"
  );
  assert.equal(nyHour, 23);
  assert.equal(classifyTimePeriod(nyHour), "Night");
});

test("computeAnalyticsDashboard deduplicates carried-forward tasks and computes all 4 sections", () => {
  const today = "2026-12-02";
  const timezone = "Asia/Kolkata";
  const range = resolveAnalyticsDateRange("7d", today);

  const dataset = {
    tasks: [
      {
        id: "t-1",
        title: "Write architecture spec",
        category: "Deep Work",
        priority: "high",
        status: "completed",
        source: "manual",
        originalScheduledDate: "2026-11-29",
        currentScheduledDate: "2026-12-01",
        completedAt: "2026-12-01T05:00:00.000Z", // 10:30 IST -> Morning
        postponementCount: 2,
        createdAt: "2026-11-29T04:00:00.000Z",
      },
      {
        id: "t-2",
        title: "Review PRs",
        category: "Engineering",
        priority: "medium",
        status: "pending",
        source: "manual",
        originalScheduledDate: "2026-12-02",
        currentScheduledDate: "2026-12-02",
        completedAt: null,
        postponementCount: 0,
        createdAt: "2026-12-02T03:00:00.000Z",
      },
    ],
    taskHistory: [
      {
        id: "h-1",
        taskId: "t-1",
        eventType: "carried_forward",
        fromDate: "2026-11-29",
        toDate: "2026-11-30",
        reason: null,
        createdAt: "2026-11-30T04:00:00.000Z",
      },
      {
        id: "h-2",
        taskId: "t-1",
        eventType: "postponed",
        fromDate: "2026-11-30",
        toDate: "2026-12-01",
        reason: "Blocked",
        createdAt: "2026-11-30T14:00:00.000Z",
      },
    ],
    dailyNotes: [
      {
        id: "n-1",
        localDate: "2026-12-01",
        mood: "focused",
        dayRating: 4,
        lifecycleStatus: "reviewed",
        reviewedAt: "2026-12-01T16:00:00.000Z",
      },
      {
        id: "n-2",
        localDate: "2026-12-02",
        mood: "energized",
        dayRating: 5,
        lifecycleStatus: "reviewed",
        reviewedAt: "2026-12-02T16:00:00.000Z",
      },
    ],
    // t-1 was carried forward across 3 days in daily_activities, should count as 1 unique planned task!
    dailyActivities: [
      {
        id: "a-1",
        taskId: "t-1",
        carriedFromActivityId: null,
        title: "Write architecture spec",
        activityKind: "planned",
        scheduledDate: "2026-11-29",
        priority: "high",
        status: "postponed",
        isFocus: true,
        completedAt: null,
      },
      {
        id: "a-2",
        taskId: "t-1",
        carriedFromActivityId: "a-1",
        title: "Write architecture spec",
        activityKind: "planned",
        scheduledDate: "2026-11-30",
        priority: "high",
        status: "postponed",
        isFocus: true,
        completedAt: null,
      },
      {
        id: "a-3",
        taskId: "t-1",
        carriedFromActivityId: "a-2",
        title: "Write architecture spec",
        activityKind: "planned",
        scheduledDate: "2026-12-01",
        priority: "high",
        status: "completed",
        isFocus: true,
        completedAt: "2026-12-01T05:00:00.000Z",
      },
      {
        id: "a-4",
        taskId: null,
        carriedFromActivityId: null,
        title: "Quick mentor sync",
        activityKind: "unplanned",
        scheduledDate: "2026-12-02",
        priority: "low",
        status: "completed",
        isFocus: false,
        completedAt: "2026-12-02T09:00:00.000Z", // 14:30 IST -> Afternoon
      },
    ],
    domains: [{ id: "d-1", name: "Backend Development" }],
    categories: [
      {
        id: "c-1",
        domainId: "d-1",
        parentCategoryId: null,
        name: "Databases & SQL",
      },
    ],
    learningItems: [
      {
        id: "l-1",
        domainId: "d-1",
        categoryId: "c-1",
        title: "Postgres Indexing",
        priority: "high",
        status: "completed",
        startDate: "2026-11-27",
        targetDate: "2026-12-05",
        completedAt: "2026-12-01T10:00:00.000Z",
        createdAt: "2026-11-27T04:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ],
    learningJournalEntries: [
      {
        id: "lj-1",
        learningItemId: "l-1",
        entryDate: "2026-11-30",
        title: "GIN vs B-Tree",
        createdAt: "2026-11-30T10:00:00.000Z",
      },
    ],
    learningReferences: [],
    milestones: [
      {
        id: "m-1",
        title: "Launch Personal Growth OS",
        priority: "high",
        status: "in_progress",
        startDate: "2026-11-01",
        targetDate: "2026-12-10",
        completedAt: null,
        domainId: "d-1",
        categoryId: "c-1",
        createdAt: "2026-11-01T00:00:00.000Z",
      },
    ],
    milestoneTaskLinks: [
      {
        milestoneId: "m-1",
        taskId: "t-1",
        taskStatus: "completed",
        taskArchivedAt: null,
      },
      {
        milestoneId: "m-1",
        taskId: "t-2",
        taskStatus: "pending",
        taskArchivedAt: null,
      },
    ],
    milestoneLearningLinks: [
      {
        milestoneId: "m-1",
        learningItemId: "l-1",
        learningStatus: "completed",
        learningArchivedAt: null,
      },
    ],
    yearGoals: [
      {
        id: "g-1",
        year: 2026,
        title: "Ship 4 major modules",
        tier: "target",
        pillar: "Career & Craft",
        quarter: "Q4",
        currentValue: 3,
        targetValue: 4,
        unit: "modules",
        momentum: "on_track",
      },
    ],
    yearPillars: [
      {
        pillar: "Career & Craft",
        currentScore: 8,
        targetScore: 9,
      },
    ],
    inboxItems: [
      {
        id: "in-1",
        title: "Add analytics charts",
        suggestedType: "task",
        status: "processed",
        convertedRecordType: "task",
        processedAt: "2026-12-01T06:00:00.000Z",
        createdAt: "2026-11-30T06:00:00.000Z",
      },
    ],
  };

  const payload = computeAnalyticsDashboard(dataset, range, today, timezone);

  // Productivity assertions
  assert.equal(payload.productivity.totalTasks, 2);
  assert.equal(payload.productivity.completedTasks, 1);
  assert.equal(payload.productivity.pendingTasks, 1);
  assert.equal(payload.productivity.completionRate, 50);
  // Deduplication of carried-forward planned task t-1
  assert.equal(payload.productivity.plannedVsActual.uniquePlannedTasks, 1);
  assert.equal(payload.productivity.plannedVsActual.uniquePlannedCompleted, 1);
  assert.equal(payload.productivity.plannedVsActual.totalUnplannedCompleted, 1);
  // Time of day: 1 Morning (t-1) + 1 Afternoon (a-4)
  assert.equal(payload.productivity.timedCompletionsCount, 2);
  assert.equal(
    payload.productivity.byTimePeriod.find((p) => p.period === "Morning")
      ?.completed,
    1
  );
  assert.equal(
    payload.productivity.byTimePeriod.find((p) => p.period === "Afternoon")
      ?.completed,
    1
  );
  // Postponements
  assert.equal(payload.productivity.postponement.eventsInRange, 2);
  assert.equal(payload.productivity.postponement.carryForwardEventsInRange, 1);
  // Inbox flow
  assert.equal(payload.productivity.inboxFlow.capturedInRange, 1);
  assert.equal(payload.productivity.inboxFlow.processedInRange, 1);

  // Consistency assertions
  // Active dates: Nov 30 (journal), Dec 1 (t-1 + note + l-1), Dec 2 (a-4 + note) -> 3 consecutive days ending Dec 2
  assert.equal(payload.consistency.currentStreak, 3);
  assert.equal(payload.consistency.endNotes.reviewedCount, 2);
  assert.equal(payload.consistency.endNotes.avgDayRating, 4.5);

  // Learning assertions
  assert.equal(payload.learning.startedInRange, 1);
  assert.equal(payload.learning.completedInRange, 1);
  assert.equal(payload.learning.journalEntriesInRange, 1);
  assert.equal(payload.learning.domainProgress[0]?.completionRate, 100);

  // Personal Growth assertions: 2 of 3 linked objectives completed -> 67%
  assert.equal(payload.personalGrowth.milestones.averageProgress, 67);
  assert.equal(payload.personalGrowth.goals.averageProgress, 75);
});
