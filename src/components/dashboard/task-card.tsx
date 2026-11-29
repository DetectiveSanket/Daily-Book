"use client";

import { Check, Circle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  DashboardTask,
  DashboardTaskPriority,
  DashboardTaskStatus,
} from "@/types/dashboard";

const PRIORITY_STYLE: Record<DashboardTaskPriority, string> = {
  high: "border-warning/40 bg-warning/12 text-warning",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-border bg-muted text-muted-foreground",
};

const STATUS_STYLE: Record<DashboardTaskStatus, string> = {
  completed: "border-success/40 bg-success/15 text-success",
  in_progress: "border-primary/40 bg-primary/12 text-primary",
  pending: "border-warning/40 bg-warning/15 text-warning",
  postponed: "border-warning/40 bg-warning/10 text-warning",
};

const STATUS_LABEL: Record<DashboardTaskStatus, string> = {
  completed: "Completed",
  in_progress: "In Progress",
  pending: "Pending",
  postponed: "Postponed",
};

export function TaskCard({
  task,
  onToggleComplete,
  onStatusChange,
}: {
  task: DashboardTask;
  onToggleComplete: (taskId: string) => void;
  onStatusChange: (taskId: string, status: DashboardTaskStatus) => void;
}) {
  const isCompleted = task.status === "completed";

  return (
    <div
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/40",
        isCompleted && "bg-muted/40"
      )}
    >
      <button
        type="button"
        onClick={() => onToggleComplete(task.id)}
        aria-label={
          isCompleted
            ? `Mark "${task.title}" as pending`
            : `Mark "${task.title}" as completed`
        }
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isCompleted
            ? "border-success bg-success text-success-foreground"
            : "border-muted-foreground/50 text-transparent hover:border-primary"
        )}
      >
        {isCompleted ? (
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
        ) : (
          <Circle className="h-3 w-3" />
        )}
      </button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p
            className={cn(
              "text-sm font-medium leading-snug",
              isCompleted && "line-through text-muted-foreground"
            )}
          >
            {task.title}
          </p>

          <select
            aria-label={`Status for ${task.title}`}
            value={task.status}
            onChange={(e) =>
              onStatusChange(task.id, e.target.value as DashboardTaskStatus)
            }
            className={cn(
              "h-6 rounded-md border px-2 text-[11px] font-medium outline-none transition-colors cursor-pointer",
              STATUS_STYLE[task.status]
            )}
          >
            <option value="pending">{STATUS_LABEL.pending}</option>
            <option value="in_progress">{STATUS_LABEL.in_progress}</option>
            <option value="completed">{STATUS_LABEL.completed}</option>
            <option value="postponed">{STATUS_LABEL.postponed}</option>
          </select>
        </div>

        {task.description && (
          <p className="text-xs text-muted-foreground">{task.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <Badge
            variant="outline"
            className={cn("text-[11px] capitalize", PRIORITY_STYLE[task.priority])}
          >
            {task.priority}
          </Badge>
          <Badge variant="outline" className="text-[11px] font-normal">
            {task.category}
          </Badge>
          {task.status === "pending" && (
            <span className="inline-flex items-center gap-1 text-[11px] text-warning">
              <Clock className="h-3 w-3" />
              Needs attention
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
