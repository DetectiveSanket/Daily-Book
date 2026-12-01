import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMilestoneProgressHistory,
  computeMilestoneDashboardStats,
  computeMilestoneProgress,
  getOverdueMilestones,
  getRecentlyCompletedMilestones,
  getUpcomingDeadlineMilestones,
} from "./milestone-metrics.ts";
import {
  createMilestoneSchema,
  linkLearningItemToMilestoneSchema,
  linkTaskToMilestoneSchema,
  updateMilestoneSchema,
} from "../validations/milestones.ts";

function makeMilestone(overrides = {}) {
  return {
    id: "m-1",
    userId: "u-1",
    title: "Ship Personal Milestones",
    description: "End-to-end feature",
    priority: "high",
    status: "in_progress",
    domainId: null,
    categoryId: null,
    startDate: "2026-11-01",
    targetDate: "2026-12-10",
    completedAt: null,
    progressNote: "",
    archivedAt: null,
    createdAt: "2026-11-01T08:00:00Z",
    updatedAt: "2026-11-15T08:00:00Z",
    ...overrides,
  };
}

function makeLinkedTask(overrides = {}) {
  return {
    linkId: "lt-1",
    milestoneId: "m-1",
    linkedAt: "2026-11-02T09:00:00Z",
    id: "t-1",
    title: "Design schema",
    description: "",
    category: null,
    priority: "medium",
    status: "completed",
    source: "milestone",
    originalScheduledDate: "2026-11-02",
    currentScheduledDate: "2026-11-02",
    completedAt: "2026-11-03T12:00:00Z",
    archivedAt: null,
    createdAt: "2026-11-02T09:00:00Z",
    updatedAt: "2026-11-03T12:00:00Z",
    ...overrides,
  };
}

function makeLinkedLearning(overrides = {}) {
  return {
    linkId: "ll-1",
    milestoneId: "m-1",
    learningItemId: "l-1",
    linkedAt: "2026-11-04T09:00:00Z",
    id: "l-1",
    title: "Next.js App Router",
    description: "",
    domainId: null,
    categoryId: null,
    priority: "medium",
    status: "in_progress",
    startDate: null,
    targetDate: null,
    completedAt: null,
    createdAt: "2026-11-01T09:00:00Z",
    updatedAt: "2026-11-04T09:00:00Z",
    ...overrides,
  };
}

describe("milestone-metrics", () => {
  const today = "2026-12-01";

  it("derives completion percentage from linked tasks and learning items", () => {
    const milestone = makeMilestone();
    const tasks = [
      makeLinkedTask({ id: "t-1", linkId: "lt-1", status: "completed" }),
      makeLinkedTask({
        id: "t-2",
        linkId: "lt-2",
        status: "pending",
        completedAt: null,
      }),
      makeLinkedTask({
        id: "t-3",
        linkId: "lt-3",
        status: "cancelled",
        completedAt: null,
      }),
    ];
    const learning = [
      makeLinkedLearning({
        id: "l-1",
        learningItemId: "l-1",
        linkId: "ll-1",
        status: "completed",
        completedAt: "2026-11-10T10:00:00Z",
      }),
      makeLinkedLearning({
        id: "l-2",
        learningItemId: "l-2",
        linkId: "ll-2",
        status: "pending",
      }),
    ];

    const progress = computeMilestoneProgress(milestone, tasks, learning, today);
    // 2 completed (t-1, l-1) out of 4 active objectives (t-1, t-2, l-1, l-2; t-3 cancelled excluded)
    assert.equal(progress.totalObjectives, 4);
    assert.equal(progress.completedObjectives, 2);
    assert.equal(progress.pendingObjectives, 2);
    assert.equal(progress.completionPercentage, 50);
    assert.equal(progress.daysRemaining, 9);
    assert.equal(progress.isOverdue, false);
    assert.equal(progress.isDueSoon, true);
  });

  it("returns 0% when no objectives are linked unless milestone is completed", () => {
    const inProgress = makeMilestone({ status: "in_progress" });
    const completed = makeMilestone({
      id: "m-2",
      status: "completed",
      completedAt: "2026-11-28T10:00:00Z",
    });

    assert.equal(
      computeMilestoneProgress(inProgress, [], [], today).completionPercentage,
      0
    );
    assert.equal(
      computeMilestoneProgress(completed, [], [], today).completionPercentage,
      100
    );
  });

  it("identifies overdue, upcoming, and recently completed milestones", () => {
    const overdue = makeMilestone({
      id: "m-overdue",
      targetDate: "2026-11-25",
      status: "in_progress",
    });
    const upcoming = makeMilestone({
      id: "m-upcoming",
      targetDate: "2026-12-08",
      status: "not_started",
    });
    const completedPastTarget = makeMilestone({
      id: "m-done",
      targetDate: "2026-11-20",
      status: "completed",
      completedAt: "2026-11-29T10:00:00Z",
    });

    const all = [overdue, upcoming, completedPastTarget];

    const overdueList = getOverdueMilestones(all, [], [], today);
    assert.deepEqual(
      overdueList.map((m) => m.id),
      ["m-overdue"]
    );

    const upcomingList = getUpcomingDeadlineMilestones(all, [], [], today);
    assert.deepEqual(
      upcomingList.map((m) => m.id),
      ["m-upcoming"]
    );

    const recentDone = getRecentlyCompletedMilestones(all);
    assert.deepEqual(
      recentDone.map((m) => m.id),
      ["m-done"]
    );
  });

  it("computes dashboard aggregate statistics accurately", () => {
    const m1 = makeMilestone({ id: "m-1", status: "in_progress", targetDate: "2026-11-20" });
    const m2 = makeMilestone({ id: "m-2", status: "completed", targetDate: "2026-12-05", completedAt: "2026-11-30T10:00:00Z" });
    const archived = makeMilestone({ id: "m-arch", archivedAt: "2026-11-10T00:00:00Z" });

    const tasks = [
      makeLinkedTask({ milestoneId: "m-1", status: "completed" }),
      makeLinkedTask({ milestoneId: "m-2", id: "t-2", linkId: "lt-2", status: "completed" }),
      makeLinkedTask({ milestoneId: "m-2", id: "t-3", linkId: "lt-3", status: "pending", completedAt: null }),
    ];

    const stats = computeMilestoneDashboardStats(
      [m1, m2],
      tasks,
      [],
      [archived],
      today
    );

    assert.equal(stats.totalActive, 2);
    assert.equal(stats.inProgressCount, 1);
    assert.equal(stats.completedCount, 1);
    assert.equal(stats.archivedCount, 1);
    assert.equal(stats.overdueCount, 1);
    assert.equal(stats.totalObjectives, 3);
    assert.equal(stats.completedObjectives, 2);
    assert.equal(stats.pendingObjectives, 1);
    assert.equal(stats.overallCompletionPercentage, 67);
  });

  it("builds chronological progress history from real events", () => {
    const m1 = makeMilestone({ id: "m-1", createdAt: "2026-11-01T08:00:00Z" });
    const tasks = [
      makeLinkedTask({
        milestoneId: "m-1",
        linkedAt: "2026-11-02T09:00:00Z",
        completedAt: "2026-11-05T14:00:00Z",
      }),
    ];
    const learning = [
      makeLinkedLearning({
        milestoneId: "m-1",
        linkedAt: "2026-11-03T10:00:00Z",
        status: "completed",
        completedAt: "2026-11-06T16:00:00Z",
      }),
    ];

    const history = buildMilestoneProgressHistory([m1], tasks, learning);
    assert.equal(history.length, 5);
    assert.equal(history[0]?.type, "learning_completed");
    assert.equal(history[1]?.type, "task_completed");
    assert.equal(history[4]?.type, "milestone_created");
  });
});

describe("milestone-validations", () => {
  it("validates milestone creation and date range constraints", () => {
    const valid = createMilestoneSchema.safeParse({
      title: "Learn System Design",
      priority: "high",
      status: "not_started",
      startDate: "2026-12-01",
      targetDate: "2026-12-31",
    });
    assert.equal(valid.success, true);

    const invalidDateRange = createMilestoneSchema.safeParse({
      title: "Invalid Dates",
      startDate: "2026-12-15",
      targetDate: "2026-12-01",
    });
    assert.equal(invalidDateRange.success, false);

    const emptyTitle = updateMilestoneSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      title: "   ",
    });
    assert.equal(emptyTitle.success, false);
  });

  it("validates UUIDs for task and learning links", () => {
    assert.equal(
      linkTaskToMilestoneSchema.safeParse({
        milestoneId: "11111111-1111-4111-8111-111111111111",
        taskId: "22222222-2222-4222-8222-222222222222",
      }).success,
      true
    );
    assert.equal(
      linkLearningItemToMilestoneSchema.safeParse({
        milestoneId: "not-a-uuid",
        learningItemId: "22222222-2222-4222-8222-222222222222",
      }).success,
      false
    );
  });
});
