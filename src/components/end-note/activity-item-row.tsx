"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import {
  CalendarArrowUp,
  Check,
  Circle,
  History,
  Pencil,
  Repeat,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";

const PRIORITY_STYLE: Record<ActivityPriority, string> = {
  high: "border-warning/40 bg-warning/10 text-warning",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-border bg-muted text-muted-foreground",
};

const STATUS_STYLE: Record<ActivityStatus, string> = {
  pending: "border-border bg-muted/60 text-foreground",
  in_progress: "border-primary/40 bg-primary/12 text-primary",
  completed: "border-success/40 bg-success/15 text-success",
  postponed: "border-warning/40 bg-warning/15 text-warning",
  blocked: "border-destructive/40 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
};

export function ActivityItemRow({
  activity,
  pendingLabel = "Planned",
  showFocusToggle = false,
  onStatusChange,
  onUpdate,
  onDelete,
  onPostponeClick,
  onHistoryClick,
}: {
  activity: DailyActivityRecord;
  pendingLabel?: string;
  showFocusToggle?: boolean;
  onStatusChange: (activityId: string, status: ActivityStatus) => void;
  onUpdate: (
    activityId: string,
    patch: { title?: string; notes?: string; priority?: ActivityPriority; isFocus?: boolean }
  ) => void;
  onDelete: (activityId: string) => void;
  onPostponeClick?: (activity: DailyActivityRecord) => void;
  onHistoryClick?: (activity: DailyActivityRecord) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(activity.title);
  const [draftNotes, setDraftNotes] = useState(activity.notes);
  const [draftPriority, setDraftPriority] = useState<ActivityPriority>(
    activity.priority
  );

  const isCompleted = activity.status === "completed";
  const isPostponed = activity.status === "postponed";
  const isCancelled = activity.status === "cancelled";

  function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    onUpdate(activity.id, {
      title: trimmed,
      notes: draftNotes.trim(),
      priority: draftPriority,
    });
    setEditing(false);
  }

  if (editing) {
    return (
      <form
        onSubmit={handleSaveEdit}
        className="space-y-2.5 rounded-xl border border-primary/40 bg-card p-3.5 shadow-2xs"
      >
        <Input
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder="Activity title..."
          autoFocus
          required
        />
        <Input
          value={draftNotes}
          onChange={(e) => setDraftNotes(e.target.value)}
          placeholder="Optional notes or context..."
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Priority"
            value={draftPriority}
            onChange={(e) =>
              setDraftPriority(e.target.value as ActivityPriority)
            }
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraftTitle(activity.title);
                setDraftNotes(activity.notes);
                setDraftPriority(activity.priority);
                setEditing(false);
              }}
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save
            </Button>
          </div>
        </div>
      </form>
    );
  }

  const showCarriedBadge =
    activity.originalScheduledDate &&
    activity.originalScheduledDate !== activity.scheduledDate;

  return (
    <div
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/35",
        (isCompleted || isCancelled) && "bg-muted/35"
      )}
    >
      <button
        type="button"
        onClick={() =>
          onStatusChange(activity.id, isCompleted ? "pending" : "completed")
        }
        aria-label={
          isCompleted
            ? `Mark "${activity.title}" as not completed`
            : `Mark "${activity.title}" as completed`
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
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "text-sm font-medium leading-snug break-words",
                (isCompleted || isCancelled) &&
                  "line-through text-muted-foreground"
              )}
            >
              {activity.title}
            </p>
            {activity.notes && (
              <p className="mt-0.5 text-xs text-muted-foreground break-words">
                {activity.notes}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label={`Status for ${activity.title}`}
              value={activity.status}
              onChange={(e) =>
                onStatusChange(activity.id, e.target.value as ActivityStatus)
              }
              className={cn(
                "h-7 rounded-md border px-2 text-[11px] font-medium outline-none transition-colors cursor-pointer",
                STATUS_STYLE[activity.status]
              )}
            >
              <option value="pending">{pendingLabel}</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="postponed">Postponed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn(
                "h-5 px-1.5 text-[10px] capitalize",
                PRIORITY_STYLE[activity.priority]
              )}
            >
              {activity.priority}
            </Badge>

            {activity.activityKind === "unplanned" && (
              <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                Unplanned
              </Badge>
            )}

            {activity.recurrenceRuleId && (
              <Badge
                variant="outline"
                className="h-5 gap-1 border-primary/35 bg-primary/10 px-1.5 text-[10px] text-primary"
              >
                <Repeat className="h-2.5 w-2.5" />
                Recurring
              </Badge>
            )}

            {(showCarriedBadge || activity.carriedFromActivityId) && (
              <Badge
                variant="outline"
                className="h-5 gap-1 border-primary/35 bg-primary/10 px-1.5 text-[10px] text-primary"
              >
                <History className="h-2.5 w-2.5" />
                {activity.originalScheduledDate &&
                activity.originalScheduledDate !== activity.scheduledDate
                  ? `Carried forward from ${format(
                      parseISO(activity.originalScheduledDate),
                      "MMM d"
                    )}`
                  : "Carried forward"}
              </Badge>
            )}

            {activity.postponementCount > 0 && (
              <Badge
                variant="outline"
                className="h-5 px-1.5 text-[10px] border-warning/40 text-warning"
              >
                Postponed {activity.postponementCount}&times;
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1">
            {showFocusToggle && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title={
                  activity.isFocus
                    ? "Remove from Today's Focus"
                    : "Mark as Today's Focus"
                }
                onClick={() =>
                  onUpdate(activity.id, { isFocus: !activity.isFocus })
                }
                className={cn(
                  "h-8 w-8 sm:h-7 sm:w-7",
                  activity.isFocus
                    ? "text-warning"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Star
                  className={cn(
                    "h-3.5 w-3.5",
                    activity.isFocus && "fill-current"
                  )}
                />
              </Button>
            )}

            {onHistoryClick && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onHistoryClick(activity)}
                title="View task & postponement history"
                aria-label={`View history for ${activity.title}`}
                className="h-8 sm:h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">History</span>
              </Button>
            )}

            {onPostponeClick && !isCompleted && !isPostponed && !isCancelled && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onPostponeClick(activity)}
                title="Move to tomorrow or another date"
                className="h-8 sm:h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <CalendarArrowUp className="h-3.5 w-3.5" />
                <span>Move</span>
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Edit activity"
              onClick={() => {
                setDraftTitle(activity.title);
                setDraftNotes(activity.notes);
                setDraftPriority(activity.priority);
                setEditing(true);
              }}
              className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Delete activity"
              onClick={() => onDelete(activity.id)}
              className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
