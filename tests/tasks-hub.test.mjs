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
  buildUnifiedTasksList,
  classifyTaskHubTab,
  computeCompletionLeadTimeLabel,
  computeTasksHubCounts,
  formatTaskTimestamp,
  isActiveDailyTaskStatus,
  mapLearningStatusToTaskStatus,
  resolveOverriddenStatus,
  shouldAutoCarryForwardStatus,
} = await import("@/lib/utils/tasks-hub");

test("isActiveDailyTaskStatus keeps not_started, pending, in_progress, blocked active and clears completed, on_hold, postponed, cancelled", () => {
  assert.equal(isActiveDailyTaskStatus("not_started"), true);
  assert.equal(isActiveDailyTaskStatus("pending"), true);
  assert.equal(isActiveDailyTaskStatus("in_progress"), true);
  assert.equal(isActiveDailyTaskStatus("blocked"), true);

  assert.equal(isActiveDailyTaskStatus("completed"), false);
  assert.equal(isActiveDailyTaskStatus("on_hold"), false);
  assert.equal(isActiveDailyTaskStatus("postponed"), false);
  assert.equal(isActiveDailyTaskStatus("cancelled"), false);
});

test("buildUnifiedTasksList deduplicates tasks and includes Learning Topics mapped to Not Started and On Hold", () => {
  const tasks = [
    {
      id: "task-1",
      title: "Ship Tasks Hub",
      description: "Single home for completed and active tasks",
      category: "Deep Work",
      priority: "high",
      status: "completed",
      source: "end_note",
      original_scheduled_date: "2026-12-10",
      current_scheduled_date: "2026-12-12",
      completed_at: "2026-12-12T16:30:00.000Z",
      postponement_count: 2,
      created_at: "2026-12-10T08:00:00.000Z",
      updated_at: "2026-12-12T16:30:00.000Z",
    },
    {
      id: "task-orphan",
      title: "Standalone Canonical Task",
      description: null,
      category: "General",
      priority: "low",
      status: "pending",
      source: "inbox",
      original_scheduled_date: "2026-12-13",
      current_scheduled_date: "2026-12-13",
      completed_at: null,
      postponement_count: 0,
      created_at: "2026-12-13T09:00:00.000Z",
      updated_at: "2026-12-13T09:00:00.000Z",
    },
  ];

  const activities = [
    {
      id: "act-dec10",
      daily_note_id: "note-1",
      task_id: "task-1",
      recurrence_rule_id: null,
      title: "Ship Tasks Hub",
      notes: "Single home for completed and active tasks",
      activity_kind: "planned",
      scheduled_date: "2026-12-10",
      priority: "high",
      status: "postponed",
      is_focus: true,
      completed_at: null,
      created_at: "2026-12-10T08:00:05.000Z",
      updated_at: "2026-12-10T22:00:00.000Z",
    },
    {
      id: "act-dec12",
      daily_note_id: "note-3",
      task_id: "task-1",
      recurrence_rule_id: null,
      title: "Ship Tasks Hub",
      notes: "Single home for completed and active tasks",
      activity_kind: "planned",
      scheduled_date: "2026-12-12",
      priority: "high",
      status: "completed",
      is_focus: true,
      completed_at: "2026-12-12T16:30:00.000Z",
      created_at: "2026-12-12T06:00:00.000Z",
      updated_at: "2026-12-12T16:30:00.000Z",
    },
  ];

  const learningItems = [
    {
      id: "li-1",
      domain_id: "dom-1",
      title: "Learn pgvector indexing",
      description: "HNSW vs IVFFlat",
      priority: "high",
      status: "pending", // Labeled "Not Started" in Learning
      start_date: null,
      target_date: "2026-12-20",
      completed_at: null,
      created_at: "2026-12-12T10:00:00.000Z",
      updated_at: "2026-12-12T10:00:00.000Z",
    },
    {
      id: "li-2",
      domain_id: "dom-1",
      title: "Rust WebAssembly Deep Dive",
      description: null,
      priority: "medium",
      status: "on_hold",
      start_date: null,
      target_date: null,
      completed_at: null,
      created_at: "2026-12-11T10:00:00.000Z",
      updated_at: "2026-12-11T10:00:00.000Z",
    },
  ];

  const domains = [{ id: "dom-1", name: "AI & Systems" }];
  const statusOverrides = { "task-orphan": "on_hold" };

  const unified = buildUnifiedTasksList({
    tasks,
    activities,
    learningItems,
    domains,
    statusOverrides,
  });

  assert.equal(unified.length, 4);

  const notStartedLearning = unified.find((i) => i.learningItemId === "li-1");
  assert.ok(notStartedLearning);
  assert.equal(notStartedLearning.itemKind, "learning_topic");
  assert.equal(notStartedLearning.status, "not_started");
  assert.equal(notStartedLearning.category, "AI & Systems");

  const onHoldLearning = unified.find((i) => i.learningItemId === "li-2");
  assert.ok(onHoldLearning);
  assert.equal(onHoldLearning.status, "on_hold");

  const overriddenOrphan = unified.find((i) => i.taskId === "task-orphan");
  assert.ok(overriddenOrphan);
  assert.equal(overriddenOrphan.status, "on_hold");
  assert.equal(
    resolveOverriddenStatus("pending", statusOverrides, "task-orphan"),
    "on_hold"
  );
  assert.equal(mapLearningStatusToTaskStatus("pending"), "not_started");
});

test("classifyTaskHubTab and computeTasksHubCounts partition all 8 tabs cleanly without double counting", () => {
  const todayDate = "2026-12-13";
  const sample = [
    { status: "completed", postponementCount: 1, scheduledDate: "2026-12-12" },
    { status: "not_started", postponementCount: 0, scheduledDate: "2026-12-13" },
    { status: "pending", postponementCount: 0, scheduledDate: "2026-12-13" },
    { status: "pending", postponementCount: 1, scheduledDate: "2026-12-16" },
    { status: "postponed", postponementCount: 1, scheduledDate: "2026-12-13" },
    { status: "in_progress", postponementCount: 0, scheduledDate: "2026-12-13" },
    { status: "on_hold", postponementCount: 0, scheduledDate: "2026-12-13" },
    { status: "blocked", postponementCount: 0, scheduledDate: "2026-12-13" },
    { status: "cancelled", postponementCount: 0, scheduledDate: "2026-12-11" },
  ];

  assert.equal(classifyTaskHubTab(sample[1], todayDate), "not_started");
  assert.equal(classifyTaskHubTab(sample[6], todayDate), "on_hold");

  const counts = computeTasksHubCounts(sample, todayDate);
  assert.equal(counts.total, 9);
  assert.equal(counts.completed, 1);
  assert.equal(counts.not_started, 1);
  assert.equal(counts.pending, 1);
  assert.equal(counts.postponed, 2);
  assert.equal(counts.in_progress, 1);
  assert.equal(counts.on_hold, 1);
  assert.equal(counts.blocked, 1);
  assert.equal(counts.cancelled, 1);
  assert.equal(
    counts.completed +
      counts.not_started +
      counts.pending +
      counts.in_progress +
      counts.on_hold +
      counts.blocked +
      counts.postponed +
      counts.cancelled,
    counts.total
  );
});

test("computeCompletionLeadTimeLabel and formatTaskTimestamp format creation/completion times", () => {
  assert.equal(
    computeCompletionLeadTimeLabel(
      "2026-12-12T10:00:00.000Z",
      "2026-12-12T12:30:00.000Z"
    ),
    "Took 2h 30m"
  );
  const formatted = formatTaskTimestamp("2026-12-12T10:00:00.000Z", "UTC");
  assert.ok(formatted.includes("Dec 12, 2026"));
});

test("shouldAutoCarryForwardStatus only rolls over pending and in_progress, pausing parked or terminal statuses", () => {
  assert.equal(shouldAutoCarryForwardStatus("pending"), true);
  assert.equal(shouldAutoCarryForwardStatus("in_progress"), true);

  assert.equal(shouldAutoCarryForwardStatus("not_started"), false);
  assert.equal(shouldAutoCarryForwardStatus("on_hold"), false);
  assert.equal(shouldAutoCarryForwardStatus("blocked"), false);
  assert.equal(shouldAutoCarryForwardStatus("completed"), false);
  assert.equal(shouldAutoCarryForwardStatus("postponed"), false);
  assert.equal(shouldAutoCarryForwardStatus("cancelled"), false);

  // Overridden parked status also halts auto-carry-forward
  const overrides = { "act-99": "on_hold" };
  const effective = resolveOverriddenStatus("pending", overrides, "act-99");
  assert.equal(shouldAutoCarryForwardStatus(effective), false);
});

test("multi-day postponed task (+5d / +10d) stays in Postponed tab until its scheduled date arrives", () => {
  const postponedFiveDaysOut = {
    status: "pending",
    postponementCount: 1,
    scheduledDate: "2026-12-25",
  };
  assert.equal(
    classifyTaskHubTab(postponedFiveDaysOut, "2026-12-20"),
    "postponed"
  );
  assert.equal(
    classifyTaskHubTab(postponedFiveDaysOut, "2026-12-25"),
    "pending"
  );
});
