import type {
  MilestonePriority,
  MilestoneProgressSummary,
  MilestoneStatus,
} from "@/types/milestones";

export const MILESTONE_STATUS_OPTIONS: Array<{
  value: MilestoneStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    value: "not_started",
    label: "Not Started",
    badgeClass: "bg-muted text-muted-foreground border-border",
  },
  {
    value: "in_progress",
    label: "In Progress",
    badgeClass: "bg-primary/15 text-primary border-primary/30",
  },
  {
    value: "completed",
    label: "Completed",
    badgeClass: "bg-success/15 text-success border-success/30",
  },
  {
    value: "on_hold",
    label: "On Hold",
    badgeClass: "bg-warning/15 text-warning border-warning/30",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    badgeClass: "bg-destructive/10 text-destructive border-destructive/20",
  },
];

export const MILESTONE_PRIORITY_OPTIONS: Array<{
  value: MilestonePriority;
  label: string;
  badgeClass: string;
}> = [
  {
    value: "high",
    label: "High",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
  },
  {
    value: "medium",
    label: "Medium",
    badgeClass: "bg-warning/15 text-warning border-warning/30",
  },
  {
    value: "low",
    label: "Low",
    badgeClass: "bg-muted text-muted-foreground border-border",
  },
];

export function getMilestoneStatusMeta(status: MilestoneStatus) {
  return (
    MILESTONE_STATUS_OPTIONS.find((s) => s.value === status) ??
    MILESTONE_STATUS_OPTIONS[0]
  );
}

export function getMilestonePriorityMeta(priority: MilestonePriority) {
  return (
    MILESTONE_PRIORITY_OPTIONS.find((p) => p.value === priority) ??
    MILESTONE_PRIORITY_OPTIONS[1]
  );
}

export function getDeadlineBadgeInfo(
  status: MilestoneStatus,
  targetDate: string | null,
  progress: MilestoneProgressSummary
): { label: string; badgeClass: string } | null {
  if (!targetDate) return null;

  if (status === "completed") {
    return {
      label: `Target ${targetDate}`,
      badgeClass: "bg-success/15 text-success border-success/30",
    };
  }

  if (progress.daysRemaining === null) return null;

  if (progress.daysRemaining < 0) {
    const overdueDays = Math.abs(progress.daysRemaining);
    return {
      label: `${overdueDays}d overdue`,
      badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
    };
  }

  if (progress.daysRemaining === 0) {
    return {
      label: "Due today",
      badgeClass: "bg-warning/20 text-warning border-warning/40",
    };
  }

  if (progress.daysRemaining <= 7) {
    return {
      label: `${progress.daysRemaining}d left`,
      badgeClass: "bg-warning/15 text-warning border-warning/30",
    };
  }

  return {
    label: `${progress.daysRemaining}d left`,
    badgeClass: "bg-muted text-muted-foreground border-border",
  };
}
