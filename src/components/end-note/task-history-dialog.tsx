"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  Archive,
  ArrowRight,
  CalendarArrowUp,
  CalendarClock,
  CheckCircle2,
  Flag,
  History,
  MessageSquareQuote,
  PlusCircle,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { getTaskHistoryAction } from "@/lib/actions/end-note";
import { cn } from "@/lib/utils";
import type {
  DailyActivityRecord,
  TaskHistoryEventType,
  TaskHistoryRecord,
} from "@/types/end-note";

const EVENT_META: Record<
  TaskHistoryEventType,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  created: {
    label: "Created",
    badgeClass: "border-primary/35 bg-primary/10 text-primary",
    dotClass: "border-primary/40 bg-primary/15 text-primary",
    icon: PlusCircle,
  },
  postponed: {
    label: "Postponed",
    badgeClass: "border-warning/40 bg-warning/15 text-warning",
    dotClass: "border-warning/50 bg-warning/15 text-warning",
    icon: CalendarArrowUp,
  },
  carried_forward: {
    label: "Carried Forward",
    badgeClass: "border-primary/35 bg-primary/10 text-primary",
    dotClass: "border-primary/40 bg-primary/15 text-primary",
    icon: ArrowRight,
  },
  rescheduled: {
    label: "Rescheduled",
    badgeClass: "border-primary/35 bg-primary/10 text-primary",
    dotClass: "border-primary/40 bg-primary/15 text-primary",
    icon: CalendarClock,
  },
  status_changed: {
    label: "Status Changed",
    badgeClass: "border-border bg-muted text-foreground",
    dotClass: "border-border bg-muted text-muted-foreground",
    icon: RefreshCw,
  },
  priority_changed: {
    label: "Priority Changed",
    badgeClass: "border-warning/40 bg-warning/10 text-warning",
    dotClass: "border-warning/40 bg-warning/10 text-warning",
    icon: Flag,
  },
  completed: {
    label: "Completed",
    badgeClass: "border-success/40 bg-success/15 text-success",
    dotClass: "border-success/50 bg-success/15 text-success",
    icon: CheckCircle2,
  },
  reopened: {
    label: "Reopened",
    badgeClass: "border-warning/40 bg-warning/10 text-warning",
    dotClass: "border-warning/40 bg-warning/15 text-warning",
    icon: RotateCcw,
  },
  archived: {
    label: "Archived",
    badgeClass: "border-border bg-muted text-muted-foreground",
    dotClass: "border-border bg-muted text-muted-foreground",
    icon: Archive,
  },
};

const STATUS_LABELS: Record<string, string> = {
  not_started: "Not Started",
  pending: "Pending",
  in_progress: "In Progress",
  on_hold: "On Hold",
  completed: "Completed",
  postponed: "Postponed",
  blocked: "Pending Response",
  cancelled: "Cancelled",
};

function formatStatusLabel(status: string | null): string {
  if (!status) return "Unknown";
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

function formatCalendarDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

function formatEventTimestamp(isoStr: string): string {
  try {
    return format(parseISO(isoStr), "MMM d, yyyy 'at' h:mm a");
  } catch {
    return isoStr;
  }
}

export function TaskHistoryDialog({
  activity,
  open,
  onOpenChange,
}: {
  activity: DailyActivityRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [records, setRecords] = useState<TaskHistoryRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(open && activity));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !activity) return;
    let cancelled = false;

    getTaskHistoryAction({
      taskId: activity.taskId,
      activityId: activity.id,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res.success) {
          setError(res.error ?? "Unable to load task history.");
          setRecords([]);
        } else {
          setRecords(res.data ?? []);
          setError(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setError("Unable to load task history.");
        setRecords([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, activity]);

  function handleRetry() {
    if (!activity) return;
    setLoading(true);
    setError(null);
    getTaskHistoryAction({
      taskId: activity.taskId,
      activityId: activity.id,
    })
      .then((res) => {
        if (!res.success) {
          setError(res.error ?? "Unable to load task history.");
          setRecords([]);
        } else {
          setRecords(res.data ?? []);
          setError(null);
        }
      })
      .catch(() => {
        setError("Unable to load task history.");
        setRecords([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }

  if (!activity) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            <History className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">Task &amp; Postponement History</span>
          </DialogTitle>
          <DialogDescription className="space-y-2 pt-0.5">
            <span className="block font-medium text-foreground break-words">
              {activity.title}
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[11px]">
                Scheduled: {formatCalendarDate(activity.scheduledDate)}
              </Badge>
              {activity.originalScheduledDate &&
                activity.originalScheduledDate !== activity.scheduledDate && (
                  <Badge
                    variant="outline"
                    className="border-primary/35 bg-primary/10 text-[11px] text-primary"
                  >
                    Original: {formatCalendarDate(activity.originalScheduledDate)}
                  </Badge>
                )}
              {activity.postponementCount > 0 && (
                <Badge
                  variant="outline"
                  className="border-warning/40 bg-warning/10 text-[11px] text-warning"
                >
                  Postponed {activity.postponementCount}&times;
                </Badge>
              )}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-[160px] flex-1 overflow-y-auto pr-1 py-1">
          {loading ? (
            <div className="space-y-3" aria-label="Loading task history">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Could not load history
                </p>
                <p className="text-xs text-muted-foreground">{error}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleRetry}
              >
                Try again
              </Button>
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/25 p-8 text-center">
              <History className="h-6 w-6 text-muted-foreground/70" />
              <p className="text-sm font-medium text-foreground">
                No history events recorded yet
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Postponements, carry-forwards, status changes, and completions
                will appear here chronologically once recorded.
              </p>
            </div>
          ) : (
            <ol
              className="relative space-y-4 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-border"
              aria-label="Chronological task history timeline"
            >
              {records.map((item) => {
                const meta = EVENT_META[item.eventType] ?? EVENT_META.status_changed;
                const Icon = meta.icon;
                const hasDateTransition = Boolean(item.fromDate || item.toDate);
                const hasStatusTransition = Boolean(
                  item.previousStatus || item.newStatus
                );
                const hasPriorityTransition = Boolean(
                  item.previousPriority || item.newPriority
                );

                return (
                  <li key={item.id} className="relative">
                    <span
                      className={cn(
                        "absolute -left-6 top-1 flex h-6 w-6 items-center justify-center rounded-full border shadow-2xs",
                        meta.dotClass
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    <div className="rounded-xl border border-border bg-card p-3.5 shadow-2xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={cn("text-[11px] font-medium", meta.badgeClass)}
                        >
                          {meta.label}
                        </Badge>
                        <time
                          dateTime={item.createdAt}
                          className="text-[11px] text-muted-foreground"
                        >
                          {formatEventTimestamp(item.createdAt)}
                        </time>
                      </div>

                      {hasDateTransition && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-foreground">
                          <span className="text-muted-foreground">Date:</span>
                          {item.fromDate && item.toDate ? (
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <span>{formatCalendarDate(item.fromDate)}</span>
                              <ArrowRight className="h-3 w-3 text-muted-foreground" />
                              <span>{formatCalendarDate(item.toDate)}</span>
                            </span>
                          ) : item.toDate ? (
                            <span className="font-medium">
                              {formatCalendarDate(item.toDate)}
                            </span>
                          ) : (
                            <span className="font-medium">
                              {formatCalendarDate(item.fromDate as string)}
                            </span>
                          )}
                        </div>
                      )}

                      {hasStatusTransition && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">Status:</span>
                          {item.previousStatus && (
                            <Badge
                              variant="outline"
                              className="h-5 px-1.5 text-[10px] text-muted-foreground"
                            >
                              {formatStatusLabel(item.previousStatus)}
                            </Badge>
                          )}
                          {item.previousStatus && item.newStatus && (
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                          )}
                          {item.newStatus && (
                            <Badge
                              variant="secondary"
                              className="h-5 px-1.5 text-[10px]"
                            >
                              {formatStatusLabel(item.newStatus)}
                            </Badge>
                          )}
                        </div>
                      )}

                      {hasPriorityTransition && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">Priority:</span>
                          {item.previousPriority && (
                            <span className="capitalize text-muted-foreground">
                              {item.previousPriority}
                            </span>
                          )}
                          {item.previousPriority && item.newPriority && (
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                          )}
                          {item.newPriority && (
                            <span className="font-medium capitalize text-foreground">
                              {item.newPriority}
                            </span>
                          )}
                        </div>
                      )}

                      {item.reason && (
                        <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-2 text-xs text-muted-foreground">
                          <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                          <p className="break-words text-foreground/90">
                            {item.reason}
                          </p>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
