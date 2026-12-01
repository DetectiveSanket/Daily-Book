import type {
  LearningPriority,
  LearningReferenceType,
  LearningStatus,
} from "@/types/learning";

export const LEARNING_STATUS_OPTIONS: Array<{
  value: LearningStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    value: "pending",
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
];

export const LEARNING_PRIORITY_OPTIONS: Array<{
  value: LearningPriority;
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

export const LEARNING_REFERENCE_TYPES: Array<{
  value: LearningReferenceType;
  label: string;
}> = [
  { value: "article", label: "Article" },
  { value: "documentation", label: "Documentation" },
  { value: "video", label: "Video" },
  { value: "book", label: "Book" },
  { value: "course", label: "Course" },
  { value: "other", label: "Other" },
];

export function getStatusMeta(status: LearningStatus) {
  return (
    LEARNING_STATUS_OPTIONS.find((s) => s.value === status) ??
    LEARNING_STATUS_OPTIONS[0]
  );
}

export function getPriorityMeta(priority: LearningPriority) {
  return (
    LEARNING_PRIORITY_OPTIONS.find((p) => p.value === priority) ??
    LEARNING_PRIORITY_OPTIONS[1]
  );
}
