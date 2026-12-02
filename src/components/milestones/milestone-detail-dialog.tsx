"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Archive,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  FolderTree,
  Link2,
  ListTodo,
  Loader2,
  Plus,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { CompletionRing } from "@/components/dashboard/completion-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  archiveMilestoneAction,
  createMilestoneObjectiveTaskAction,
  deleteMilestoneAction,
  linkLearningItemToMilestoneAction,
  linkTaskToMilestoneAction,
  unlinkLearningItemFromMilestoneAction,
  unlinkTaskFromMilestoneAction,
  updateMilestoneLearningStatusAction,
  updateMilestoneStatusAction,
  updateMilestoneTaskStatusAction,
} from "@/lib/actions/milestones";
import { cn } from "@/lib/utils";
import {
  buildMilestoneProgressHistory,
  computeMilestoneProgress,
} from "@/lib/utils/milestone-metrics";
import type { ActivityPriority, ActivityStatus } from "@/types/end-note";
import type { LearningItemRecord, LearningStatus } from "@/types/learning";
import type {
  MilestoneLinkedLearningItem,
  MilestoneLinkedTask,
  MilestoneRecord,
  MilestoneStatus,
  MilestoneTaskOption,
} from "@/types/milestones";
import {
  getDeadlineBadgeInfo,
  getMilestonePriorityMeta,
  getMilestoneStatusMeta,
  MILESTONE_STATUS_OPTIONS,
} from "./milestone-constants";

interface MilestoneDetailDialogProps {
  milestone: MilestoneRecord | null;
  todayDate: string;
  domainName?: string | null;
  categoryPath?: string | null;
  linkedTasks: MilestoneLinkedTask[];
  linkedLearningItems: MilestoneLinkedLearningItem[];
  availableTasks: MilestoneTaskOption[];
  availableLearningItems: LearningItemRecord[];
  onOpenChange: (open: boolean) => void;
  onEdit: (milestone: MilestoneRecord) => void;
  onMilestoneUpdated: (milestone: MilestoneRecord) => void;
  onMilestoneArchived: (milestone: MilestoneRecord) => void;
  onMilestoneDeleted: (milestoneId: string) => void;
  onTaskLinked: (
    linkedTask: MilestoneLinkedTask,
    newTaskOption?: MilestoneTaskOption
  ) => void;
  onTaskUnlinked: (milestoneId: string, taskId: string) => void;
  onTaskStatusUpdated: (updatedTask: MilestoneTaskOption) => void;
  onLearningLinked: (linkedItem: MilestoneLinkedLearningItem) => void;
  onLearningUnlinked: (milestoneId: string, learningItemId: string) => void;
  onLearningStatusUpdated: (
    learningItemId: string,
    status: LearningStatus,
    completedAt: string | null,
    updatedAt: string
  ) => void;
}

export function MilestoneDetailDialog({
  milestone,
  todayDate,
  domainName,
  categoryPath,
  linkedTasks,
  linkedLearningItems,
  availableTasks,
  availableLearningItems,
  onOpenChange,
  onEdit,
  onMilestoneUpdated,
  onMilestoneArchived,
  onMilestoneDeleted,
  onTaskLinked,
  onTaskUnlinked,
  onTaskStatusUpdated,
  onLearningLinked,
  onLearningUnlinked,
  onLearningStatusUpdated,
}: MilestoneDetailDialogProps) {
  const [objectiveTitle, setObjectiveTitle] = useState("");
  const [objectivePriority, setObjectivePriority] =
    useState<ActivityPriority>("medium");
  const [objectiveDate, setObjectiveDate] = useState(todayDate);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [selectedLearningId, setSelectedLearningId] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const milestoneTasks = useMemo(
    () =>
      milestone
        ? linkedTasks.filter((t) => t.milestoneId === milestone.id)
        : [],
    [milestone, linkedTasks]
  );

  const milestoneLearning = useMemo(
    () =>
      milestone
        ? linkedLearningItems.filter((l) => l.milestoneId === milestone.id)
        : [],
    [milestone, linkedLearningItems]
  );

  const unlinkedTasks = useMemo(() => {
    const linkedIds = new Set(milestoneTasks.map((t) => t.id));
    return availableTasks.filter((t) => !linkedIds.has(t.id) && !t.archivedAt);
  }, [availableTasks, milestoneTasks]);

  const unlinkedLearning = useMemo(() => {
    const linkedIds = new Set(milestoneLearning.map((l) => l.learningItemId));
    return availableLearningItems.filter((l) => !linkedIds.has(l.id));
  }, [availableLearningItems, milestoneLearning]);

  const progress = useMemo(() => {
    if (!milestone) return null;
    return computeMilestoneProgress(
      milestone,
      linkedTasks,
      linkedLearningItems,
      todayDate
    );
  }, [milestone, linkedTasks, linkedLearningItems, todayDate]);

  const historyEvents = useMemo(() => {
    if (!milestone) return [];
    return buildMilestoneProgressHistory(
      [milestone],
      linkedTasks,
      linkedLearningItems,
      milestone.id
    );
  }, [milestone, linkedTasks, linkedLearningItems]);

  if (!milestone || !progress) return null;

  const statusMeta = getMilestoneStatusMeta(milestone.status);
  const priorityMeta = getMilestonePriorityMeta(milestone.priority);
  const deadlineBadge = getDeadlineBadgeInfo(
    milestone.status,
    milestone.targetDate,
    progress
  );

  const handleStatusChange = async (nextStatus: MilestoneStatus) => {
    setIsBusy(true);
    try {
      const res = await updateMilestoneStatusAction(milestone.id, nextStatus);
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to update status.");
        return;
      }
      onMilestoneUpdated(res.data);
      toast.success("Milestone status updated");
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objectiveTitle.trim()) return;
    setIsBusy(true);
    try {
      const res = await createMilestoneObjectiveTaskAction({
        milestoneId: milestone.id,
        title: objectiveTitle.trim(),
        priority: objectivePriority,
        scheduledDate: objectiveDate || todayDate,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to add objective.");
        return;
      }
      onTaskLinked(res.data.linkedTask, res.data.taskOption);
      setObjectiveTitle("");
      toast.success("Objective added and linked to Tasks");
    } finally {
      setIsBusy(false);
    }
  };

  const handleLinkExistingTask = async () => {
    if (!selectedTaskId) return;
    setIsBusy(true);
    try {
      const res = await linkTaskToMilestoneAction({
        milestoneId: milestone.id,
        taskId: selectedTaskId,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to link task.");
        return;
      }
      onTaskLinked(res.data);
      setSelectedTaskId("");
      toast.success("Task linked to milestone");
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlinkTask = async (taskId: string) => {
    setIsBusy(true);
    try {
      const res = await unlinkTaskFromMilestoneAction({
        milestoneId: milestone.id,
        taskId,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to unlink task.");
        return;
      }
      onTaskUnlinked(milestone.id, taskId);
      toast.success("Task unlinked");
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleTask = async (task: MilestoneLinkedTask) => {
    const nextStatus: ActivityStatus =
      task.status === "completed" ? "pending" : "completed";
    setIsBusy(true);
    try {
      const res = await updateMilestoneTaskStatusAction({
        taskId: task.id,
        status: nextStatus,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to update task.");
        return;
      }
      onTaskStatusUpdated(res.data);
    } finally {
      setIsBusy(false);
    }
  };

  const handleLinkLearning = async () => {
    if (!selectedLearningId) return;
    setIsBusy(true);
    try {
      const res = await linkLearningItemToMilestoneAction({
        milestoneId: milestone.id,
        learningItemId: selectedLearningId,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to link learning topic.");
        return;
      }
      onLearningLinked(res.data);
      setSelectedLearningId("");
      toast.success("Learning topic linked");
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlinkLearning = async (learningItemId: string) => {
    setIsBusy(true);
    try {
      const res = await unlinkLearningItemFromMilestoneAction({
        milestoneId: milestone.id,
        learningItemId,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to unlink learning topic.");
        return;
      }
      onLearningUnlinked(milestone.id, learningItemId);
      toast.success("Learning topic unlinked");
    } finally {
      setIsBusy(false);
    }
  };

  const handleLearningStatusChange = async (
    learningItemId: string,
    status: LearningStatus
  ) => {
    setIsBusy(true);
    try {
      const res = await updateMilestoneLearningStatusAction({
        learningItemId,
        status,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to update learning topic.");
        return;
      }
      onLearningStatusUpdated(
        res.data.id,
        res.data.status,
        res.data.completedAt,
        res.data.updatedAt
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleArchive = async () => {
    setIsBusy(true);
    try {
      const res = await archiveMilestoneAction(milestone.id);
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to archive milestone.");
        return;
      }
      onMilestoneArchived(res.data);
      onOpenChange(false);
      toast.success("Milestone archived");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    setIsBusy(true);
    try {
      const res = await deleteMilestoneAction(milestone.id);
      if (!res.success) {
        toast.error(res.error ?? "Failed to delete milestone.");
        return;
      }
      onMilestoneDeleted(milestone.id);
      onOpenChange(false);
      toast.success("Milestone deleted");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(milestone)}
      onOpenChange={(open) => {
        if (!open) setConfirmDelete(false);
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn("text-xs", statusMeta.badgeClass)}
              >
                {statusMeta.label}
              </Badge>
              <Badge
                variant="outline"
                className={cn("text-xs", priorityMeta.badgeClass)}
              >
                {priorityMeta.label} Priority
              </Badge>
              {deadlineBadge && (
                <Badge
                  variant="outline"
                  className={cn("text-xs", deadlineBadge.badgeClass)}
                >
                  {deadlineBadge.label}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Milestone status"
                value={milestone.status}
                disabled={isBusy}
                onChange={(e) =>
                  handleStatusChange(e.target.value as MilestoneStatus)
                }
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
              >
                {MILESTONE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => onEdit(milestone)}
              >
                <Edit3 className="mr-1 h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>

          <div>
            <DialogTitle className="text-xl">{milestone.title}</DialogTitle>
            {milestone.description ? (
              <DialogDescription className="mt-1 whitespace-pre-line text-sm">
                {milestone.description}
              </DialogDescription>
            ) : (
              <DialogDescription className="mt-1 text-xs">
                Break this milestone into smaller objectives by creating tasks or
                linking existing tasks and learning topics.
              </DialogDescription>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {(domainName || categoryPath) && (
              <span className="inline-flex items-center gap-1">
                <FolderTree className="h-3.5 w-3.5" />
                {[domainName, categoryPath].filter(Boolean).join(" / ")}
              </span>
            )}
            {milestone.startDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Start: {milestone.startDate}
              </span>
            )}
            {milestone.targetDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Target: {milestone.targetDate}
              </span>
            )}
          </div>
        </DialogHeader>

        {/* Derived Progress Overview */}
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <CompletionRing percentage={progress.completionPercentage} />
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">
                  {progress.completedObjectives} of {progress.totalObjectives}{" "}
                  objectives completed
                </span>
                <span className="text-xs text-muted-foreground">
                  {progress.pendingObjectives} pending
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    progress.isOverdue ? "bg-destructive" : "bg-primary"
                  )}
                  style={{ width: `${progress.completionPercentage}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span>
                  Tasks: {progress.completedTasks}/{progress.totalTasks}{" "}
                  completed
                </span>
                <span>
                  Learning: {progress.completedLearningItems}/
                  {progress.totalLearningItems} completed
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Add Smaller Objective (creates canonical task) */}
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <Plus className="h-4 w-4 text-primary" />
              Add Smaller Objective
            </h4>
            <span className="text-xs text-muted-foreground">
              Creates a linked task
            </span>
          </div>

          <form
            onSubmit={handleCreateObjective}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              placeholder="e.g., Draft API contract & validation schema"
              value={objectiveTitle}
              onChange={(e) => setObjectiveTitle(e.target.value)}
              maxLength={160}
              className="flex-1"
            />
            <select
              aria-label="Objective priority"
              value={objectivePriority}
              onChange={(e) =>
                setObjectivePriority(e.target.value as ActivityPriority)
              }
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <Input
              type="date"
              aria-label="Objective scheduled date"
              value={objectiveDate}
              onChange={(e) => setObjectiveDate(e.target.value)}
              className="w-full sm:w-36"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isBusy || !objectiveTitle.trim()}
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Add"
              )}
            </Button>
          </form>
        </div>

        {/* Linked Tasks */}
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <ListTodo className="h-4 w-4 text-primary" />
              Linked Tasks ({milestoneTasks.length})
            </h4>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <select
                aria-label="Select existing task to link"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-xs sm:max-w-[220px]"
              >
                <option value="">Link existing task...</option>
                {unlinkedTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.currentScheduledDate})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={isBusy || !selectedTaskId}
                onClick={handleLinkExistingTask}
              >
                <Link2 className="mr-1 h-3.5 w-3.5" />
                Link
              </Button>
            </div>
          </div>

          {milestoneTasks.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">
              No tasks linked yet. Add an objective above or link an existing
              task.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {milestoneTasks.map((task) => {
                const isDone = task.status === "completed";
                return (
                  <div
                    key={task.linkId}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleTask(task)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground hover:text-primary" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-sm font-medium",
                            isDone && "text-muted-foreground line-through"
                          )}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {task.currentScheduledDate} · {task.priority} ·{" "}
                          {task.status.replace("_", " ")}
                        </p>
                      </div>
                    </button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleUnlinkTask(task.id)}
                      disabled={isBusy}
                      title="Unlink task"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Linked Learning Items */}
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <BookOpen className="h-4 w-4 text-primary" />
              Linked Learning Topics ({milestoneLearning.length})
            </h4>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <select
                aria-label="Select learning topic to link"
                value={selectedLearningId}
                onChange={(e) => setSelectedLearningId(e.target.value)}
                className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-xs sm:max-w-[220px]"
              >
                <option value="">Link learning topic...</option>
                {unlinkedLearning.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={isBusy || !selectedLearningId}
                onClick={handleLinkLearning}
              >
                <Link2 className="mr-1 h-3.5 w-3.5" />
                Link
              </Button>
            </div>
          </div>

          {milestoneLearning.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">
              No learning topics linked yet.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {milestoneLearning.map((item) => (
                <div
                  key={item.linkId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-sm font-medium",
                        item.status === "completed" &&
                          "text-muted-foreground line-through"
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.priority} priority
                      {item.targetDate ? ` · Target ${item.targetDate}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Status for ${item.title}`}
                      value={item.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        handleLearningStatusChange(
                          item.learningItemId,
                          e.target.value as LearningStatus
                        )
                      }
                      className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="pending">Not Started</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="on_hold">On Hold</option>
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleUnlinkLearning(item.learningItemId)}
                      disabled={isBusy}
                      title="Unlink learning topic"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reflection Note & Progress History */}
        {milestone.progressNote && (
          <div className="space-y-1.5 rounded-xl border border-border p-4">
            <h4 className="text-sm font-semibold">Progress Note</h4>
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {milestone.progressNote}
            </p>
          </div>
        )}

        <div className="space-y-2.5 rounded-xl border border-border p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="h-4 w-4 text-primary" />
            Progress History
          </h4>
          {historyEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground">No history yet.</p>
          ) : (
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {historyEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-foreground">
                      {ev.title}:
                    </span>{" "}
                    <span className="text-muted-foreground">{ev.summary}</span>
                  </div>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {ev.activityDate}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Danger / Archive Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {!milestone.archivedAt ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleArchive}
              disabled={isBusy}
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              Archive Milestone
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              This milestone is archived.
            </span>
          )}

          {!confirmDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
              disabled={isBusy}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-destructive">
                Delete permanently?
              </span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isBusy}
              >
                Confirm Delete
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={isBusy}
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
