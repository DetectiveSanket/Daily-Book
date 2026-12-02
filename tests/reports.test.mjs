import test from "node:test";
import assert from "node:assert/strict";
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

const { resolveReportPeriod } = await import(
  "../src/lib/utils/reports-date.ts"
);
const { computeReportsPayload } = await import(
  "../src/lib/utils/reports-metrics.ts"
);
const { generateReportPdfBytes } = await import(
  "../src/lib/utils/reports-pdf.ts"
);
const { reportQuerySchema } = await import(
  "../src/lib/validations/reports.ts"
);

function createBaseDataset() {
  return {
    tasks: [
      {
        id: "t-1",
        title: "Ship Reports Module",
        category: "Engineering",
        priority: "high",
        status: "completed",
        source: "planned",
        originalScheduledDate: "2026-11-30",
        currentScheduledDate: "2026-12-02",
        completedAt: "2026-12-02T19:00:00.000Z", // 2026-12-03T00:30:00+05:30 in Asia/Kolkata!
        postponementCount: 1,
        createdAt: "2026-11-30T05:00:00.000Z",
      },
      {
        id: "t-2",
        title: "Review Architecture",
        category: "Engineering",
        priority: "medium",
        status: "postponed",
        source: "planned",
        originalScheduledDate: "2026-12-01",
        currentScheduledDate: "2026-12-03",
        completedAt: null,
        postponementCount: 2,
        createdAt: "2026-12-01T05:00:00.000Z",
      },
    ],
    taskHistory: [
      {
        id: "th-1",
        taskId: "t-2",
        eventType: "postponed",
        fromDate: "2026-12-01",
        toDate: "2026-12-03",
        reason: "Blocked on API spec",
        createdAt: "2026-12-01T14:00:00.000Z",
      },
    ],
    dailyNotes: [
      {
        id: "dn-1",
        localDate: "2026-12-02",
        title: "Deep Work Wednesday",
        slogan: "Stay consistent",
        mood: "focused",
        dayRating: 4,
        lifecycleStatus: "reviewed",
        overallSummary: "Solid progress on Reports.",
        accomplishmentsNote: "Completed backend metrics",
        pendingNote: "Finalize UI polish",
        wentWellNote: "Zero distractions in morning",
        challengesNote: "Timezone edge cases",
        learningNote: "Learned PDF 1.4 object streams",
        unplannedNote: "",
        tomorrowNote: "Run full test suite",
        customSections: [],
      },
    ],
    dailyActivities: [
      // Same canonical task t-1 carried forward from Nov 30 to Dec 2
      {
        id: "da-1",
        taskId: "t-1",
        carriedFromActivityId: null,
        title: "Ship Reports Module",
        notes: "",
        activityKind: "planned",
        sectionKey: "todays_plan",
        scheduledDate: "2026-11-30",
        priority: "high",
        status: "postponed",
        isFocus: true,
        completedAt: null,
      },
      {
        id: "da-2",
        taskId: "t-1",
        carriedFromActivityId: "da-1",
        title: "Ship Reports Module",
        notes: "Finished core logic",
        activityKind: "planned",
        sectionKey: "todays_plan",
        scheduledDate: "2026-12-02",
        priority: "high",
        status: "completed",
        isFocus: true,
        completedAt: "2026-12-02T10:00:00.000Z",
      },
      {
        id: "da-3",
        taskId: "t-2",
        carriedFromActivityId: null,
        title: "Review Architecture",
        notes: "",
        activityKind: "planned",
        sectionKey: "todays_plan",
        scheduledDate: "2026-12-01",
        priority: "medium",
        status: "postponed",
        isFocus: false,
        completedAt: null,
      },
      {
        id: "da-next",
        taskId: null,
        carriedFromActivityId: null,
        title: "Prepare Release Notes",
        notes: "",
        activityKind: "planned",
        sectionKey: "todays_plan",
        scheduledDate: "2026-12-03",
        priority: "high",
        status: "pending",
        isFocus: true,
        completedAt: null,
      },
    ],
    domains: [{ id: "dom-1", name: "Systems Engineering" }],
    categories: [{ id: "cat-1", domainId: "dom-1", name: "TypeScript" }],
    learningItems: [
      {
        id: "l-1",
        domainId: "dom-1",
        categoryId: "cat-1",
        title: "PDF Specification",
        priority: "high",
        status: "completed",
        startDate: "2026-12-01",
        targetDate: "2026-12-02",
        completedAt: "2026-12-02T09:00:00.000Z",
        createdAt: "2026-12-01T08:00:00.000Z",
      },
    ],
    learningJournalEntries: [
      {
        id: "lj-1",
        learningItemId: "l-1",
        entryDate: "2026-12-02",
        title: "XRef tables",
        whatLearned: "Byte offsets must be 10-digit zero padded.",
        keyConcepts: "Catalog, Pages, Type1 Font",
        difficulties: "",
        createdAt: "2026-12-02T09:15:00.000Z",
      },
    ],
    learningReferences: [
      {
        id: "lr-1",
        learningItemId: "l-1",
        title: "ISO 32000-1",
        referenceType: "documentation",
        url: "https://example.com/pdf",
        createdAt: "2026-12-02T08:30:00.000Z",
      },
    ],
    milestones: [
      {
        id: "m-1",
        title: "Complete Q4 Growth OS",
        priority: "high",
        status: "in_progress",
        startDate: "2026-11-01",
        targetDate: "2026-12-15",
        completedAt: null,
        progressNote: "80% done",
        createdAt: "2026-11-01T08:00:00.000Z",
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
        taskStatus: "postponed",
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
    yearBlueprint: {
      year: 2026,
      wordOfYear: "Mastery",
      northStarMantra: "Build things that last.",
    },
    yearGoals: [
      {
        id: "yg-1",
        title: "Launch 4 core modules",
        tier: "target",
        pillar: "Career & Craft",
        quarter: "Q4",
        currentValue: 3,
        targetValue: 4,
        unit: "modules",
        progressPercent: 75,
        momentum: "on_track",
        pinnedToToday: true,
      },
    ],
    inboxItems: [
      {
        id: "in-1",
        title: "Add keyboard shortcuts",
        suggestedType: "idea",
        status: "new",
        convertedRecordType: null,
        priority: "medium",
        processedAt: null,
        createdAt: "2026-12-02T07:00:00.000Z",
      },
    ],
  };
}

test("resolveReportPeriod resolves daily, weekly (Mon-Sun), and monthly boundaries", () => {
  const daily = resolveReportPeriod("daily", "2026-12-02", "2026-12-02");
  assert.equal(daily.from, "2026-12-02");
  assert.equal(daily.to, "2026-12-02");
  assert.equal(daily.prevAnchorDate, "2026-12-01");
  assert.equal(daily.canGoNext, false);
  assert.equal(daily.isCurrentPeriod, true);

  const weekly = resolveReportPeriod("weekly", "2026-12-02", "2026-12-02");
  assert.equal(weekly.from, "2026-11-30");
  assert.equal(weekly.to, "2026-12-06");
  assert.equal(weekly.totalDays, 7);
  assert.equal(weekly.elapsedDays, 3);
  assert.equal(weekly.canGoNext, false);

  const monthly = resolveReportPeriod("monthly", "2026-11-15", "2026-12-02");
  assert.equal(monthly.from, "2026-11-01");
  assert.equal(monthly.to, "2026-11-30");
  assert.equal(monthly.totalDays, 30);
  assert.equal(monthly.elapsedDays, 30);
  assert.equal(monthly.canGoNext, true);
  assert.equal(monthly.nextAnchorDate, "2026-12-01");
});

test("reportQuerySchema validates type and calendar date", () => {
  const valid = reportQuerySchema.safeParse({ type: "weekly", date: "2026-12-02" });
  assert.equal(valid.success, true);

  const invalidDate = reportQuerySchema.safeParse({
    type: "daily",
    date: "2026-02-30",
  });
  assert.equal(invalidDate.success, false);
});

test("computeReportsPayload deduplicates carried-forward tasks in weekly report and includes all modules", () => {
  const dataset = createBaseDataset();
  const weeklyPeriod = resolveReportPeriod("weekly", "2026-12-02", "2026-12-02");
  const payload = computeReportsPayload(
    dataset,
    weeklyPeriod,
    "2026-12-02",
    "Asia/Kolkata",
    true
  );

  // t-1 appeared on Nov 30 (postponed) and Dec 2 (completed), t-2 on Dec 1 (postponed),
  // and da-next on Dec 3 (pending within the same Mon-Sun week).
  // Deduplicated canonical count must be 3, not 4!
  assert.equal(payload.overview.totalTasks, 3);
  assert.equal(payload.overview.completedTasks, 1);
  assert.equal(payload.overview.completionRate, 33);
  assert.equal(payload.postponedActivities.length, 1);
  assert.equal(payload.postponedActivities[0].latestReason, "Blocked on API spec");
  assert.equal(payload.learning.completedItems.length, 1);
  assert.equal(payload.learning.journalEntries.length, 1);
  assert.equal(payload.milestones.activeMilestones[0].completionPercentage, 67);
  assert.equal(payload.yearContext.wordOfYear, "Mastery");
  assert.equal(payload.inbox.unprocessedBacklogCount, 1);
});

test("computeReportsPayload builds daily report with tomorrow focus and empty state", () => {
  const dataset = createBaseDataset();
  const dailyPeriod = resolveReportPeriod("daily", "2026-12-02", "2026-12-02");
  const payload = computeReportsPayload(
    dataset,
    dailyPeriod,
    "2026-12-02",
    "Asia/Kolkata",
    true
  );

  assert.equal(payload.hasAnyData, true);
  assert.equal(payload.dailyNote?.dayRating, 4);
  assert.equal(payload.upcoming.nextDate, "2026-12-03");
  assert.equal(payload.upcoming.tomorrowsFocus.length, 1);
  assert.equal(payload.upcoming.tomorrowsFocus[0].title, "Prepare Release Notes");

  // Empty date should report hasAnyData = false and zero invented achievements
  const emptyPeriod = resolveReportPeriod("daily", "2026-10-01", "2026-12-02");
  const emptyPayload = computeReportsPayload(
    dataset,
    emptyPeriod,
    "2026-12-02",
    "Asia/Kolkata",
    true
  );
  assert.equal(emptyPayload.hasAnyData, false);
  assert.equal(emptyPayload.achievements.length, 0);
});

test("generateReportPdfBytes generates valid PDF 1.4 output matching period", () => {
  const dataset = createBaseDataset();
  const monthlyPeriod = resolveReportPeriod("monthly", "2026-12-02", "2026-12-02");
  const payload = computeReportsPayload(
    dataset,
    monthlyPeriod,
    "2026-12-02",
    "Asia/Kolkata",
    true
  );

  const bytes = generateReportPdfBytes(payload);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.startsWith("%PDF-1.4\n"));
  assert.ok(text.includes("Monthly Report"));
  assert.ok(text.includes("2026-12-01 to 2026-12-31"));
  assert.ok(text.includes("Ship Reports Module"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
});
