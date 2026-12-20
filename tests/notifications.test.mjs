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
      const basePath = path.join(srcRoot, specifier.slice(2));
      const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.tsx`,
        path.join(basePath, "index.ts"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  applyCadencePresetToSlots,
  buildDefaultNotificationPreferences,
  buildSlotNotificationMessage,
  evaluateDueNotificationSlots,
  evaluateSmartSkip,
  resolveNotificationPreferences,
  sanitizeInternalRedirectPath,
} = await import("@/lib/utils/notifications");

test("default preferences configure 10 AM, 5 PM, 9 PM rhythm and https://daily-book-three.vercel.app redirect URL", () => {
  const prefs = buildDefaultNotificationPreferences("sanket@example.com");
  assert.equal(prefs.appBaseUrl, "https://daily-book-three.vercel.app");
  assert.equal(prefs.cadencePreset, "complete_3");
  assert.equal(prefs.slots.morning.enabled, true);
  assert.equal(prefs.slots.morning.time, "10:00");
  assert.equal(prefs.slots.midday.enabled, true);
  assert.equal(prefs.slots.midday.time, "17:00");
  assert.equal(prefs.slots.evening.enabled, true);
  assert.equal(prefs.slots.evening.time, "21:00");
  assert.equal(prefs.slots.custom.enabled, false);

  const onePerDay = applyCadencePresetToSlots("essential_1", prefs.slots);
  assert.equal(onePerDay.morning.enabled, true);
  assert.equal(onePerDay.midday.enabled, false);
  assert.equal(onePerDay.evening.enabled, false);

  const fourPerDay = applyCadencePresetToSlots("custom_4", prefs.slots);
  assert.equal(fourPerDay.custom.enabled, true);
});

test("evaluateDueNotificationSlots triggers 10 AM, 5 PM, and 9 PM IST accurately and prevents same-day duplicates", () => {
  const prefs = resolveNotificationPreferences({}, "sanket@example.com");

  // 10:05 AM IST = 04:35 UTC on Monday 2026-12-21
  const morningUtc = new Date("2026-12-21T04:35:00.000Z");
  const morningEval = evaluateDueNotificationSlots({
    prefs,
    now: morningUtc,
    timezone: "Asia/Kolkata",
  });
  assert.equal(morningEval.localDate, "2026-12-21");
  assert.deepEqual(morningEval.dueSlots, ["morning"]);

  // Once marked sent for 2026-12-21, another cron run at 10:30 AM IST will NOT double-send
  const afterMorningPrefs = {
    ...prefs,
    lastSentBySlot: { morning: "2026-12-21" },
  };
  const duplicateCheck = evaluateDueNotificationSlots({
    prefs: afterMorningPrefs,
    now: new Date("2026-12-21T05:00:00.000Z"),
    timezone: "Asia/Kolkata",
  });
  assert.deepEqual(duplicateCheck.dueSlots, []);

  // 5:00 PM IST = 11:30 UTC
  const middayEval = evaluateDueNotificationSlots({
    prefs: afterMorningPrefs,
    now: new Date("2026-12-21T11:30:00.000Z"),
    timezone: "Asia/Kolkata",
  });
  assert.deepEqual(middayEval.dueSlots, ["midday"]);

  // 9:00 PM IST = 15:30 UTC
  const eveningEval = evaluateDueNotificationSlots({
    prefs: {
      ...afterMorningPrefs,
      lastSentBySlot: { morning: "2026-12-21", midday: "2026-12-21" },
    },
    now: new Date("2026-12-21T15:30:00.000Z"),
    timezone: "Asia/Kolkata",
  });
  assert.deepEqual(eveningEval.dueSlots, ["evening"]);
});

test("evaluateSmartSkip avoids nagging at 9 PM when END Note is already reviewed", () => {
  const prefs = buildDefaultNotificationPreferences("sanket@example.com");
  const baseSnapshot = {
    userId: "u-1",
    displayName: "Sanket",
    email: "sanket@example.com",
    timezone: "Asia/Kolkata",
    localDate: "2026-12-21",
    formattedDate: "Mon, Dec 21, 2026",
    slogan: "Small daily improvements compound.",
    highPriorityTasks: [],
    otherPendingTasks: [],
    completedTodayTasks: [
      {
        id: "t-1",
        title: "Ship email reminders",
        priority: "high",
        status: "completed",
        isFocus: true,
        scheduledDate: "2026-12-21",
        postponementCount: 0,
      },
    ],
    stalledCarryForwardCount: 0,
    totalTodayCount: 1,
    completedTodayCount: 1,
    activePendingCount: 0,
    completionRatePct: 100,
    unprocessedInboxCount: 0,
    endNoteStatus: "reviewed",
    streakDays: 5,
  };

  const eveningSkip = evaluateSmartSkip("evening", baseSnapshot, prefs);
  assert.equal(eveningSkip.skip, true);

  const draftSnapshot = { ...baseSnapshot, endNoteStatus: "draft" };
  assert.equal(evaluateSmartSkip("evening", draftSnapshot, prefs).skip, false);
});

test("buildSlotNotificationMessage builds 10 AM High-Priority, 5 PM Mid-Day, and 9 PM END Note emails with safe deep links", () => {
  const prefs = buildDefaultNotificationPreferences("sanket@example.com");
  const snapshot = {
    userId: "u-1",
    displayName: "Sanket Talekar",
    email: "sanket@example.com",
    timezone: "Asia/Kolkata",
    localDate: "2026-12-21",
    formattedDate: "Mon, Dec 21, 2026",
    slogan: "Consistency beats intensity.",
    highPriorityTasks: [
      {
        id: "t-high",
        title: "Prepare system design review <v2>",
        priority: "high",
        status: "in_progress",
        isFocus: true,
        scheduledDate: "2026-12-21",
        postponementCount: 2,
      },
    ],
    otherPendingTasks: [
      {
        id: "t-med",
        title: "Update documentation",
        priority: "medium",
        status: "pending",
        isFocus: false,
        scheduledDate: "2026-12-21",
        postponementCount: 0,
      },
    ],
    completedTodayTasks: [
      {
        id: "t-done",
        title: "Morning standup notes",
        priority: "low",
        status: "completed",
        isFocus: false,
        scheduledDate: "2026-12-21",
        postponementCount: 0,
      },
    ],
    stalledCarryForwardCount: 1,
    totalTodayCount: 3,
    completedTodayCount: 1,
    activePendingCount: 2,
    completionRatePct: 33,
    unprocessedInboxCount: 4,
    endNoteStatus: "draft",
    streakDays: 6,
  };

  const morningMsg = buildSlotNotificationMessage("morning", snapshot, prefs);
  assert.ok(morningMsg.subject.includes("1 High-Priority Task"));
  assert.ok(morningMsg.html.includes("Prepare system design review &lt;v2&gt;"));
  assert.ok(!morningMsg.html.includes("<v2>"));
  assert.equal(
    morningMsg.primaryUrl,
    "https://daily-book-three.vercel.app/tasks?tab=pending"
  );

  const middayMsg = buildSlotNotificationMessage("midday", snapshot, prefs);
  assert.ok(middayMsg.subject.includes("1/3 Completed (33%)"));
  assert.ok(middayMsg.html.includes("Update Task Statuses Now"));

  const eveningMsg = buildSlotNotificationMessage("evening", snapshot, prefs);
  assert.ok(
    eveningMsg.subject.includes("Complete your end notes before the day ends")
  );
  assert.equal(
    eveningMsg.primaryUrl,
    "https://daily-book-three.vercel.app/end-note?date=2026-12-21&tab=eod"
  );
});

test("sanitizeInternalRedirectPath preserves internal query strings and blocks external open redirects", () => {
  assert.equal(
    sanitizeInternalRedirectPath("/end-note?date=2026-12-21&tab=eod"),
    "/end-note?date=2026-12-21&tab=eod"
  );
  assert.equal(sanitizeInternalRedirectPath("//evil.example.com"), "/home");
  assert.equal(
    sanitizeInternalRedirectPath("https://evil.example.com/phish"),
    "/home"
  );
});
