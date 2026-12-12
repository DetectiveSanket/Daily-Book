"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarCheck2, CheckCircle2, Plus, Repeat, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { isActiveDailyTaskStatus } from "@/lib/utils/tasks-hub";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";
import { ActivityItemRow } from "./activity-item-row";

export function TodaysPlanTab({
  activities,
  isMutating,
  onCreateActivity,
  onStatusChange,
  onUpdateActivity,
  onDeleteActivity,
  onPostponeClick,
  onHistoryClick,
  onNewRecurringClick,
}: {
  activities: DailyActivityRecord[];
  isMutating: boolean;
  onCreateActivity: (input: {
    title: string;
    notes?: string;
    activityKind: ActivityKind;
    priority: ActivityPriority;
    isFocus: boolean;
  }) => Promise<void>;
  onStatusChange: (activityId: string, status: ActivityStatus) => void;
  onUpdateActivity: (
    activityId: string,
    patch: {
      title?: string;
      notes?: string;
      priority?: ActivityPriority;
      isFocus?: boolean;
    }
  ) => void;
  onDeleteActivity: (activityId: string) => void;
  onPostponeClick: (activity: DailyActivityRecord) => void;
  onHistoryClick?: (activity: DailyActivityRecord) => void;
  onNewRecurringClick?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [priority, setPriority] = useState<ActivityPriority>("medium");
  const [isFocus, setIsFocus] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "not_started" | "pending" | "in_progress" | "blocked"
  >("all");

  const planned = useMemo(
    () => activities.filter((a) => a.activityKind === "planned"),
    [activities]
  );

  const activePlanned = useMemo(
    () => planned.filter((a) => isActiveDailyTaskStatus(a.status)),
    [planned]
  );

  const stats = useMemo(() => {
    let completed = 0;
    let active = 0;
    let postponed = 0;
    for (const item of planned) {
      if (item.status === "completed") completed += 1;
      else if (item.status === "postponed") postponed += 1;
      else if (item.status !== "cancelled") active += 1;
    }
    return { total: planned.length, completed, active, postponed };
  }, [planned]);

  const focusItems = useMemo(
    () => activePlanned.filter((a) => a.isFocus),
    [activePlanned]
  );

  const filteredItems = useMemo(() => {
    return activePlanned.filter((item) => {
      if (focusItems.length > 0 && item.isFocus) return false;
      if (filter === "not_started") return item.status === "not_started";
      if (filter === "pending") return item.status === "pending";
      if (filter === "in_progress") return item.status === "in_progress";
      if (filter === "blocked") return item.status === "blocked";
      return true;
    });
  }, [activePlanned, focusItems.length, filter]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    await onCreateActivity({
      title: trimmed,
      notes: notes.trim() || undefined,
      activityKind: "planned",
      priority,
      isFocus,
    });
    setTitle("");
    setNotes("");
    setIsFocus(false);
    setShowNotesInput(false);
  }

  return (
    <div className="space-y-5">
      {/* Quick Add Planned Activity */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarCheck2 className="h-4 w-4 text-primary" />
                Plan Your Activities
              </CardTitle>
              <CardDescription>
                Define what you intend to accomplish today. Planned tasks stay
                linked to your canonical task history.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-xs">
                {stats.active} Active
              </Badge>
              {stats.completed > 0 && (
                <Link
                  href="/tasks?tab=completed"
                  className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success transition-colors hover:bg-success/20"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {stats.completed} Done &middot; View
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
              {stats.postponed > 0 && (
                <Link
                  href="/tasks?tab=postponed"
                  className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning transition-colors hover:bg-warning/20"
                >
                  {stats.postponed} Postponed
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
              {onNewRecurringClick && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={onNewRecurringClick}
                  className="gap-1"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  New Recurring
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Add a planned activity for this day..."
                className="flex-1"
                disabled={isMutating}
              />
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Activity priority"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as ActivityPriority)
                  }
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <Button
                  type="button"
                  variant={isFocus ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setIsFocus((v) => !v)}
                  title="Mark as Today's Focus (1-3 top priorities)"
                  className={cn(
                    "h-9 gap-1 px-2.5",
                    isFocus && "border-warning/40 text-warning"
                  )}
                >
                  <Star
                    className={cn("h-3.5 w-3.5", isFocus && "fill-current")}
                  />
                  <span>Focus</span>
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isMutating || !title.trim()}
                  className="h-9 flex-1 sm:flex-none gap-1 shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowNotesInput((v) => !v)}
                className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                {showNotesInput ? "Hide notes" : "+ Add optional notes"}
              </button>
            </div>

            {showNotesInput && (
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes, success criteria, or context..."
                disabled={isMutating}
              />
            )}
          </form>
        </CardContent>
      </Card>

      {/* Today's Focus (1-3) */}
      {focusItems.length > 0 && (
        <Card className="border-warning/30 bg-warning/5 shadow-2xs">
          <CardHeader className="pb-2.5">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Star className="h-4 w-4 fill-warning text-warning" />
              Today&apos;s Focus ({focusItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {focusItems.map((item) => (
              <ActivityItemRow
                key={item.id}
                activity={item}
                pendingLabel="Planned"
                showFocusToggle
                onStatusChange={onStatusChange}
                onUpdate={onUpdateActivity}
                onDelete={onDeleteActivity}
                onPostponeClick={onPostponeClick}
                onHistoryClick={onHistoryClick}
              />
            ))}
          </CardContent>
        </Card>
      )}

      {/* All Planned Activities */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              {focusItems.length > 0
                ? `Other Planned Activities (${filteredItems.length})`
                : `Planned Activities (${filteredItems.length})`}
            </CardTitle>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "all", label: "All Active" },
                  { key: "not_started", label: "Not Started" },
                  { key: "pending", label: "Pending" },
                  { key: "in_progress", label: "In Progress" },
                  { key: "blocked", label: "Pending Response" },
                ] as const
              ).map(({ key, label }) => (
                <Button
                  key={key}
                  type="button"
                  size="xs"
                  variant={filter === key ? "default" : "outline"}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium">
                {activePlanned.length === 0 && stats.completed > 0
                  ? "All planned tasks for today are completed!"
                  : planned.length === 0
                    ? "No planned activities yet"
                    : "No active tasks match this filter"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activePlanned.length === 0 && stats.completed > 0
                  ? "Completed tasks have moved to your Completed Tasks list."
                  : planned.length === 0
                    ? "Add your first planned activity above to start structuring your day."
                    : "Switch filter to view all active planned tasks."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredItems.map((item) => (
                <ActivityItemRow
                  key={item.id}
                  activity={item}
                  pendingLabel="Planned"
                  showFocusToggle
                  onStatusChange={onStatusChange}
                  onUpdate={onUpdateActivity}
                  onDelete={onDeleteActivity}
                  onPostponeClick={onPostponeClick}
                  onHistoryClick={onHistoryClick}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
