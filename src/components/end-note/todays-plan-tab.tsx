"use client";

import { useMemo, useState } from "react";
import { CalendarCheck2, Plus, Repeat, Star } from "lucide-react";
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
  const [filter, setFilter] = useState<"all" | "active" | "completed" | "postponed">("all");

  const planned = useMemo(
    () => activities.filter((a) => a.activityKind === "planned"),
    [activities]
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
    () => planned.filter((a) => a.isFocus),
    [planned]
  );

  const filteredItems = useMemo(() => {
    return planned.filter((item) => {
      if (focusItems.length > 0 && item.isFocus) return false;
      if (filter === "active") {
        return item.status === "pending" || item.status === "in_progress";
      }
      if (filter === "completed") return item.status === "completed";
      if (filter === "postponed") return item.status === "postponed";
      return true;
    });
  }, [planned, focusItems.length, filter]);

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
              <Badge
                variant="outline"
                className="border-success/40 bg-success/10 text-xs text-success"
              >
                {stats.completed} Done
              </Badge>
              {stats.postponed > 0 && (
                <Badge
                  variant="outline"
                  className="border-warning/40 bg-warning/10 text-xs text-warning"
                >
                  {stats.postponed} Postponed
                </Badge>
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
              {(["all", "active", "completed", "postponed"] as const).map(
                (key) => (
                  <Button
                    key={key}
                    type="button"
                    size="xs"
                    variant={filter === key ? "default" : "outline"}
                    onClick={() => setFilter(key)}
                    className="capitalize"
                  >
                    {key}
                  </Button>
                )
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium">
                {planned.length === 0
                  ? "No planned activities yet"
                  : "No activities match this filter"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {planned.length === 0
                  ? "Add your first planned activity above to start structuring your day."
                  : "Switch filter to view all planned activities."}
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
