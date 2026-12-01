"use client";

import {
  Archive,
  BookOpen,
  Calendar,
  CheckCircle2,
  Edit3,
  FolderTree,
  ListTodo,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  MilestoneProgressSummary,
  MilestoneRecord,
  MilestoneStatus,
} from "@/types/milestones";
import {
  getDeadlineBadgeInfo,
  getMilestonePriorityMeta,
  getMilestoneStatusMeta,
} from "./milestone-constants";

interface MilestoneCardProps {
  milestone: MilestoneRecord;
  progress: MilestoneProgressSummary;
  domainName?: string | null;
  categoryPath?: string | null;
  isArchivedView?: boolean;
  onOpenDetail: (milestone: MilestoneRecord) => void;
  onEdit?: (milestone: MilestoneRecord) => void;
  onQuickStatusChange?: (milestoneId: string, status: MilestoneStatus) => void;
  onArchive?: (milestoneId: string) => void;
  onRestore?: (milestoneId: string) => void;
  onDelete?: (milestoneId: string) => void;
}

export function MilestoneCard({
  milestone,
  progress,
  domainName,
  categoryPath,
  isArchivedView = false,
  onOpenDetail,
  onEdit,
  onQuickStatusChange,
  onArchive,
  onRestore,
  onDelete,
}: MilestoneCardProps) {
  const statusMeta = getMilestoneStatusMeta(milestone.status);
  const priorityMeta = getMilestonePriorityMeta(milestone.priority);
  const deadlineBadge = getDeadlineBadgeInfo(
    milestone.status,
    milestone.targetDate,
    progress
  );

  const progressBarColor =
    milestone.status === "completed" || progress.completionPercentage === 100
      ? "bg-success"
      : progress.isOverdue
        ? "bg-destructive"
        : "bg-primary";

  return (
    <Card
      className={cn(
        "group flex flex-col justify-between transition-all hover:border-primary/40 hover:shadow-sm",
        progress.isOverdue && "border-destructive/40"
      )}
    >
      <CardHeader className="space-y-2.5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn("text-[11px] font-medium", statusMeta.badgeClass)}
            >
              {statusMeta.label}
            </Badge>
            <Badge
              variant="outline"
              className={cn("text-[11px] font-medium", priorityMeta.badgeClass)}
            >
              {priorityMeta.label}
            </Badge>
          </div>

          {deadlineBadge && (
            <Badge
              variant="outline"
              className={cn("text-[11px] font-medium", deadlineBadge.badgeClass)}
            >
              {deadlineBadge.label}
            </Badge>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(milestone)}
          className="text-left focus:outline-none"
        >
          <h3 className="line-clamp-2 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
            {milestone.title}
          </h3>
          {milestone.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {milestone.description}
            </p>
          )}
        </button>

        {(domainName || categoryPath) && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <FolderTree className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {[domainName, categoryPath].filter(Boolean).join(" / ")}
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">
              {progress.totalObjectives > 0
                ? `${progress.completedObjectives} of ${progress.totalObjectives} objectives`
                : "No linked objectives yet"}
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {progress.completionPercentage}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                progressBarColor
              )}
              style={{ width: `${progress.completionPercentage}%` }}
            />
          </div>
        </div>

        {/* Linked counts & dates */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ListTodo className="h-3.5 w-3.5" />
              {progress.completedTasks}/{progress.totalTasks} tasks
            </span>
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" />
              {progress.completedLearningItems}/{progress.totalLearningItems}{" "}
              learning
            </span>
          </div>

          {milestone.targetDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {milestone.targetDate}
            </span>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onOpenDetail(milestone)}
          >
            Open Objectives
          </Button>

          <div className="flex items-center gap-1">
            {!isArchivedView ? (
              <>
                {onQuickStatusChange && milestone.status === "not_started" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-primary hover:text-primary"
                    onClick={() =>
                      onQuickStatusChange(milestone.id, "in_progress")
                    }
                    title="Start milestone"
                  >
                    <Play className="mr-1 h-3.5 w-3.5" />
                    Start
                  </Button>
                )}
                {onQuickStatusChange &&
                  milestone.status !== "completed" &&
                  milestone.status !== "cancelled" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-success hover:text-success"
                      onClick={() =>
                        onQuickStatusChange(milestone.id, "completed")
                      }
                      title="Mark completed"
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      Complete
                    </Button>
                  )}
                {onEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => onEdit(milestone)}
                    title="Edit milestone"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                )}
                {onArchive && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => onArchive(milestone.id)}
                    title="Archive milestone"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            ) : (
              <>
                {onRestore && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => onRestore(milestone.id)}
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" />
                    Restore
                  </Button>
                )}
                {onDelete && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    onClick={() => onDelete(milestone.id)}
                    title="Delete permanently"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
