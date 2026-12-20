"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format, nextMonday, parseISO } from "date-fns";
import {
  CalendarArrowUp,
  Flag,
  GraduationCap,
  Inbox,
  Loader2,
  PauseCircle,
  Target,
} from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  routeTaskToDestinationAction,
  type RouteTaskOutcome,
  type TaskRouteDestination,
} from "@/lib/actions/tasks";
import { cn } from "@/lib/utils";
import type { ActivityPriority } from "@/types/end-note";

export interface RoutableTaskTarget {
  id: string;
  activityId?: string | null;
  taskId?: string | null;
  title: string;
  notes?: string;
  priority: ActivityPriority;
  scheduledDate: string;
  postponementCount?: number;
}

const DESTINATION_CARDS: ReadonlyArray<{
  key: TaskRouteDestination;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
}> = [
  {
    key: "tomorrows_focus",
    title: "Tomorrow's Focus",
    subtitle: "Move to tomorrow & pin in your Top 3 Focus Priorities.",
    icon: Target,
    iconClass: "text-primary",
  },
  {
    key: "reschedule",
    title: "Pick Date (Postpone)",
    subtitle: "Schedule for tomorrow, +5d, +10d, or any exact calendar date.",
    icon: CalendarArrowUp,
    iconClass: "text-warning",
  },
  {
    key: "learning",
    title: "Move to Learning",
    subtitle: "Convert into a Learning Topic & stop daily carry-forward.",
    icon: GraduationCap,
    iconClass: "text-emerald-500",
  },
  {
    key: "milestone",
    title: "Move to Milestone",
    subtitle: "Turn a 5–10+ day effort into a Personal Milestone.",
    icon: Flag,
    iconClass: "text-sky-500",
  },
  {
    key: "park_status",
    title: "Park Status (Hold / Backlog)",
    subtitle: "Set On Hold, Not Started, or Pending Response (no auto-rollover).",
    icon: PauseCircle,
    iconClass: "text-amber-500",
  },
  {
    key: "inbox",
    title: "Move to Inbox",
    subtitle: "Send back to Inbox backlog to re-organize when you have time.",
    icon: Inbox,
    iconClass: "text-violet-500",
  },
];

export function TaskRouteDialog({
  task,
  todayDate,
  domains = [],
  defaultDestination = "reschedule",
  open,
  onOpenChange,
  onRouted,
}: {
  task: RoutableTaskTarget | null;
  todayDate: string;
  domains?: ReadonlyArray<{ id: string; name: string }>;
  defaultDestination?: TaskRouteDestination;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRouted?: (outcome: RouteTaskOutcome, task: RoutableTaskTarget) => void;
}) {
  const router = useRouter();
  const anchorStr =
    task && task.scheduledDate > todayDate ? task.scheduledDate : todayDate;
  const anchorDate = parseISO(anchorStr);
  const tomorrowDate = format(addDays(parseISO(todayDate), 1), "yyyy-MM-dd");
  const nextFromAnchor = format(addDays(anchorDate, 1), "yyyy-MM-dd");
  const in3Days = format(addDays(parseISO(todayDate), 3), "yyyy-MM-dd");
  const in5Days = format(addDays(parseISO(todayDate), 5), "yyyy-MM-dd");
  const in10Days = format(addDays(parseISO(todayDate), 10), "yyyy-MM-dd");
  const mondayNext = format(nextMonday(parseISO(todayDate)), "yyyy-MM-dd");

  const [destination, setDestination] =
    useState<TaskRouteDestination>(defaultDestination);
  const [targetDate, setTargetDate] = useState<string>(nextFromAnchor);
  const [pinAsFocus, setPinAsFocus] = useState<boolean>(false);
  const [reason, setReason] = useState<string>("");
  const [domainId, setDomainId] = useState<string>("");
  const [learningStatus, setLearningStatus] = useState<
    "in_progress" | "pending" | "on_hold"
  >("in_progress");
  const [milestoneTargetDate, setMilestoneTargetDate] =
    useState<string>(in10Days);
  const [parkStatus, setParkStatus] = useState<
    "on_hold" | "not_started" | "blocked" | "cancelled"
  >("on_hold");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!task) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!task || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const effectiveTargetDate =
        destination === "tomorrows_focus"
          ? tomorrowDate
          : destination === "reschedule"
            ? targetDate
            : destination === "milestone"
              ? milestoneTargetDate || undefined
              : undefined;

      const res = await routeTaskToDestinationAction({
        destination,
        activityId: task.activityId,
        taskId: task.taskId,
        title: task.title,
        notes: task.notes,
        priority: task.priority,
        targetDate: effectiveTargetDate,
        reason: reason.trim() || undefined,
        pinAsFocus,
        domainId: domainId || null,
        learningStatus,
        parkStatus,
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to move task.");
        return;
      }

      const outcome = res.data;
      onRouted?.(outcome, task);
      onOpenChange(false);
      router.refresh();

      if (destination === "tomorrows_focus") {
        toast.success(
          `Pinned to Tomorrow's Focus (${format(parseISO(tomorrowDate), "MMM d")})`,
          {
            action: outcome.href
              ? {
                  label: "Open",
                  onClick: () => router.push(outcome.href!),
                }
              : undefined,
          }
        );
      } else if (destination === "reschedule") {
        toast.success(
          `Scheduled for ${format(parseISO(targetDate), "MMM d, yyyy")}`
        );
      } else if (destination === "learning") {
        toast.success("Moved task into Learning Topics", {
          description: "Removed from daily carry-forward.",
          action: outcome.href
            ? {
                label: "Open Topic",
                onClick: () => router.push(outcome.href!),
              }
            : undefined,
        });
      } else if (destination === "milestone") {
        toast.success("Converted task into a Personal Milestone", {
          description: "Removed from daily carry-forward.",
          action: {
            label: "Open Milestones",
            onClick: () => router.push("/milestones"),
          },
        });
      } else if (destination === "inbox") {
        toast.success("Moved task back to Inbox", {
          description: "Removed from daily carry-forward.",
          action: {
            label: "Open Inbox",
            onClick: () => router.push("/inbox"),
          },
        });
      } else if (destination === "park_status") {
        const label =
          parkStatus === "on_hold"
            ? "On Hold"
            : parkStatus === "not_started"
              ? "Not Started"
              : parkStatus === "blocked"
                ? "Pending Response"
                : "Cancelled";
        toast.success(`Parked task as ${label} (auto-carry-forward paused)`);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="flex items-center gap-2">
              <CalendarArrowUp className="h-4 w-4 text-primary" />
              Move or Route Task
            </DialogTitle>
            {(task.postponementCount ?? 0) > 0 && (
              <Badge
                variant="outline"
                className="border-warning/40 bg-warning/10 text-[10px] text-warning"
              >
                Carried forward {task.postponementCount}&times;
              </Badge>
            )}
          </div>
          <DialogDescription>
            Choose where &ldquo;{task.title}&rdquo; belongs so unfinished tasks
            don&apos;t pile up in daily carry-forward.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Destination Grid */}
          <div className="grid gap-2 sm:grid-cols-2">
            {DESTINATION_CARDS.map((card) => {
              const Icon = card.icon;
              const selected = destination === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setDestination(card.key)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all",
                    selected
                      ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                      : "border-border/80 bg-card hover:border-primary/35"
                  )}
                >
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", card.iconClass)} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Destination-Specific Controls */}
          {destination === "tomorrows_focus" && (
            <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3.5 text-xs">
              <p className="font-semibold text-foreground">
                What Tomorrow&apos;s Focus does:
              </p>
              <p className="leading-relaxed text-muted-foreground">
                Moves this task to{" "}
                <strong className="text-foreground">
                  {format(parseISO(tomorrowDate), "EEEE, MMM d, yyyy")}
                </strong>{" "}
                and marks it as a{" "}
                <strong className="text-primary">Top Focus Priority</strong> in
                your Tomorrow&apos;s Focus planner so you tackle it first thing
                tomorrow.
              </p>
            </div>
          )}

          {destination === "reschedule" && (
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs">Quick postpone presets</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Tomorrow", date: tomorrowDate },
                    { label: "In 3 days", date: in3Days },
                    { label: "In 5 days", date: in5Days },
                    { label: "In 10 days", date: in10Days },
                    { label: "Next Mon", date: mondayNext },
                  ].map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      size="xs"
                      variant={targetDate === preset.date ? "default" : "outline"}
                      onClick={() => setTargetDate(preset.date)}
                    >
                      {preset.label} ({format(parseISO(preset.date), "MMM d")})
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="route-target-date" className="text-xs">
                    Or pick exact date
                  </Label>
                  <Input
                    id="route-target-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="route-reason" className="text-xs">
                    Reason (optional)
                  </Label>
                  <Input
                    id="route-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Needs 5-day block next week"
                    maxLength={300}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={pinAsFocus}
                  onChange={(e) => setPinAsFocus(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border accent-primary"
                />
                <span>Also pin as a Top Focus Priority on that date</span>
              </label>
            </div>
          )}

          {destination === "learning" && (
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <p className="text-xs text-muted-foreground">
                Creates a dedicated Learning Topic (with journal &amp; resource
                support) and removes this item from daily task carry-forward.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="route-learning-status" className="text-xs">
                    Initial Learning Status
                  </Label>
                  <select
                    id="route-learning-status"
                    value={learningStatus}
                    onChange={(e) =>
                      setLearningStatus(
                        e.target.value as "in_progress" | "pending" | "on_hold"
                      )
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="in_progress">Currently Learning (In Progress)</option>
                    <option value="pending">Not Started</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>

                {domains.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="route-learning-domain" className="text-xs">
                      Learning Domain (optional)
                    </Label>
                    <select
                      id="route-learning-domain"
                      value={domainId}
                      onChange={(e) => setDomainId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Unassigned</option>
                      {domains.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {destination === "milestone" && (
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <p className="text-xs text-muted-foreground">
                Best when a task actually requires 5, 10, or more days. Converts
                it into a Milestone and stops daily carry-forward clutter.
              </p>
              <div className="space-y-1.5">
                <Label className="text-xs">Target completion window</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "5 Days", date: in5Days },
                    { label: "10 Days", date: in10Days },
                    {
                      label: "14 Days",
                      date: format(addDays(parseISO(todayDate), 14), "yyyy-MM-dd"),
                    },
                    {
                      label: "30 Days",
                      date: format(addDays(parseISO(todayDate), 30), "yyyy-MM-dd"),
                    },
                  ].map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      size="xs"
                      variant={
                        milestoneTargetDate === preset.date
                          ? "default"
                          : "outline"
                      }
                      onClick={() => setMilestoneTargetDate(preset.date)}
                    >
                      {preset.label} ({format(parseISO(preset.date), "MMM d")})
                    </Button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="route-milestone-date" className="text-xs">
                    Target date
                  </Label>
                  <Input
                    id="route-milestone-date"
                    type="date"
                    min={todayDate}
                    value={milestoneTargetDate}
                    onChange={(e) => setMilestoneTargetDate(e.target.value)}
                  />
                </div>
                {domains.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="route-milestone-domain" className="text-xs">
                      Domain (optional)
                    </Label>
                    <select
                      id="route-milestone-domain"
                      value={domainId}
                      onChange={(e) => setDomainId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Unassigned</option>
                      {domains.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {destination === "park_status" && (
            <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <Label htmlFor="route-park-status" className="text-xs">
                Choose parked status (pauses daily carry-forward)
              </Label>
              <select
                id="route-park-status"
                value={parkStatus}
                onChange={(e) =>
                  setParkStatus(
                    e.target.value as
                      | "on_hold"
                      | "not_started"
                      | "blocked"
                      | "cancelled"
                  )
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="on_hold">On Hold (Paused until ready)</option>
                <option value="not_started">Not Started (Backlog)</option>
                <option value="blocked">
                  Pending Response (Waiting on someone else)
                </option>
                <option value="cancelled">Cancelled (Drop task)</option>
              </select>
            </div>
          )}

          {destination === "inbox" && (
            <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 text-xs text-muted-foreground">
              Moves this item into your <strong className="text-foreground">Inbox</strong>{" "}
              as an unprocessed capture and removes it from your daily schedule so
              you can decide what to do with it later without daily carry-forward
              clutter.
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              {destination === "tomorrows_focus"
                ? "Pin to Tomorrow's Focus"
                : destination === "reschedule"
                  ? "Schedule Task"
                  : destination === "learning"
                    ? "Move to Learning"
                    : destination === "milestone"
                      ? "Move to Milestones"
                      : destination === "inbox"
                        ? "Move to Inbox"
                        : "Park Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
