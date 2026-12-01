"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  CalendarArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  deleteDailyActivityAction,
  updateDailyActivityAction,
} from "@/lib/actions/end-note";
import {
  assignExistingTaskToDateAction,
  carryForwardToTomorrowAction,
  createTomorrowTaskAction,
  getTomorrowsFocusSeedAction,
  reorderFocusPrioritiesAction,
  rescheduleTomorrowActivityAction,
  saveTomorrowIntentionAction,
  toggleFocusPriorityAction,
} from "@/lib/actions/tomorrows-focus";
import { cn } from "@/lib/utils";
import { addDaysToIsoDate } from "@/lib/utils/date";
import type { ActivityPriority, DailyActivityRecord } from "@/types/end-note";
import type {
  ExistingTaskCandidate,
  TomorrowsFocusSeed,
} from "@/types/tomorrows-focus";

const PRIORITY_BADGE_MAP: Record<
  ActivityPriority,
  { label: string; className: string }
> = {
  high: {
    label: "High",
    className: "bg-destructive/12 text-destructive border-destructive/25",
  },
  medium: {
    label: "Medium",
    className: "bg-warning/15 text-warning border-warning/30",
  },
  low: {
    label: "Low",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export function TomorrowsFocusDashboard({
  initialSeed,
}: {
  initialSeed: TomorrowsFocusSeed;
}) {
  const [seed, setSeed] = useState<TomorrowsFocusSeed>(initialSeed);
  const [intentionNote, setIntentionNote] = useState(initialSeed.intentionNote);
  const [isSavingIntention, setIsSavingIntention] = useState(false);
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New task form
  const [newTitle, setNewTitle] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newPriority, setNewPriority] = useState<ActivityPriority>("high");
  const [newIsFocus, setNewIsFocus] = useState(
    initialSeed.topPriorities.length < 3
  );
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  // Existing tasks search
  const [poolSearch, setPoolSearch] = useState("");

  // Carry forward multi-select
  const [selectedCarryIds, setSelectedCarryIds] = useState<Set<string>>(
    new Set()
  );
  const [isCarryingForward, setIsCarryingForward] = useState(false);

  // Edit dialog state
  const [editingActivity, setEditingActivity] =
    useState<DailyActivityRecord | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editPriority, setEditPriority] = useState<ActivityPriority>("medium");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Reschedule dialog state
  const [rescheduleActivity, setRescheduleActivity] =
    useState<DailyActivityRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(
    addDaysToIsoDate(initialSeed.selectedDate, 1)
  );
  const [isRescheduling, setIsRescheduling] = useState(false);

  const selectedDateObj = useMemo(
    () => parseISO(seed.selectedDate),
    [seed.selectedDate]
  );

  const carriedTaskIdSet = useMemo(
    () => new Set(seed.carriedTaskIdsOnSelectedDate),
    [seed.carriedTaskIdsOnSelectedDate]
  );

  const filteredPool = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    if (!q) return seed.existingTasksPool;
    return seed.existingTasksPool.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [seed.existingTasksPool, poolSearch]);

  async function refreshForDate(dateStr: string) {
    setIsLoadingDate(true);
    const res = await getTomorrowsFocusSeedAction(dateStr);
    setIsLoadingDate(false);
    if (res.success && res.data) {
      setSeed(res.data);
      setIntentionNote(res.data.intentionNote);
      setNewIsFocus(res.data.topPriorities.length < 3);
      setSelectedCarryIds(new Set());
    } else {
      toast.error(res.error ?? "Failed to load plan for selected date.");
    }
  }

  async function handleSaveIntention() {
    setIsSavingIntention(true);
    const res = await saveTomorrowIntentionAction({
      targetDate: seed.selectedDate,
      intentionNote,
    });
    setIsSavingIntention(false);
    if (!res.success) {
      toast.error(res.error ?? "Failed to save intention.");
      return;
    }
    toast.success("Intention saved");
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || isCreatingTask) return;

    setIsCreatingTask(true);
    const res = await createTomorrowTaskAction({
      targetDate: seed.selectedDate,
      title: trimmed,
      notes: newNotes.trim() || undefined,
      priority: newPriority,
      isFocus: newIsFocus,
    });
    setIsCreatingTask(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to add task.");
      return;
    }

    setNewTitle("");
    setNewNotes("");
    toast.success(
      res.data.isFocus
        ? "Added to Top 3 Priorities"
        : "Added to Additional Tasks"
    );
    await refreshForDate(seed.selectedDate);
  }

  async function handleAssignExisting(
    task: ExistingTaskCandidate,
    asFocus: boolean
  ) {
    setBusyId(task.id);
    const res = await assignExistingTaskToDateAction({
      taskId: task.id,
      targetDate: seed.selectedDate,
      isFocus: asFocus,
    });
    setBusyId(null);

    if (!res.success) {
      toast.error(res.error ?? "Could not schedule task.");
      return;
    }

    toast.success(`Scheduled "${task.title}"`);
    await refreshForDate(seed.selectedDate);
  }

  async function handleToggleFocus(
    activity: DailyActivityRecord,
    nextFocus: boolean
  ) {
    setBusyId(activity.id);
    const res = await toggleFocusPriorityAction({
      activityId: activity.id,
      isFocus: nextFocus,
    });
    setBusyId(null);

    if (!res.success) {
      toast.error(res.error ?? "Could not update priority placement.");
      return;
    }

    toast.success(
      nextFocus ? "Promoted to Top 3 Priorities" : "Moved to Additional Tasks"
    );
    await refreshForDate(seed.selectedDate);
  }

  async function handleMovePriority(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= seed.topPriorities.length) return;

    const reordered = [...seed.topPriorities];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setSeed((prev) => ({
      ...prev,
      topPriorities: reordered,
    }));

    const res = await reorderFocusPrioritiesAction({
      targetDate: seed.selectedDate,
      orderedIds: reordered.map((a) => a.id),
    });

    if (!res.success) {
      toast.error(res.error ?? "Failed to save priority order.");
      await refreshForDate(seed.selectedDate);
    }
  }

  function openEditDialog(activity: DailyActivityRecord) {
    setEditingActivity(activity);
    setEditTitle(activity.title);
    setEditNotes(activity.notes);
    setEditPriority(activity.priority);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingActivity || isSavingEdit) return;
    const trimmed = editTitle.trim();
    if (!trimmed) return;

    setIsSavingEdit(true);
    const res = await updateDailyActivityAction({
      activityId: editingActivity.id,
      title: trimmed,
      notes: editNotes.trim(),
      priority: editPriority,
    });
    setIsSavingEdit(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to update task.");
      return;
    }

    setEditingActivity(null);
    toast.success("Task updated");
    await refreshForDate(seed.selectedDate);
  }

  function openRescheduleDialog(activity: DailyActivityRecord) {
    setRescheduleActivity(activity);
    setRescheduleDate(addDaysToIsoDate(activity.scheduledDate, 1));
  }

  async function handleConfirmReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleActivity || isRescheduling) return;

    setIsRescheduling(true);
    const res = await rescheduleTomorrowActivityAction({
      activityId: rescheduleActivity.id,
      newDate: rescheduleDate,
    });
    setIsRescheduling(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to reschedule task.");
      return;
    }

    setRescheduleActivity(null);
    toast.success(`Rescheduled to ${rescheduleDate}`);
    await refreshForDate(seed.selectedDate);
  }

  async function handleRemoveActivity(activity: DailyActivityRecord) {
    setBusyId(activity.id);
    const res = await deleteDailyActivityAction(activity.id);
    setBusyId(null);

    if (!res.success) {
      toast.error(res.error ?? "Failed to remove task.");
      return;
    }

    toast.success("Removed from plan");
    await refreshForDate(seed.selectedDate);
  }

  async function handleCarryForwardSelected() {
    if (selectedCarryIds.size === 0 || isCarryingForward) return;
    if (seed.selectedDate <= seed.todayDate) {
      toast.error("Select an upcoming date after today to carry tasks forward.");
      return;
    }

    setIsCarryingForward(true);
    const res = await carryForwardToTomorrowAction({
      activityIds: Array.from(selectedCarryIds),
      targetDate: seed.selectedDate,
    });
    setIsCarryingForward(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Could not carry tasks forward.");
      return;
    }

    toast.success(
      `Carried forward ${res.data.movedCount} task${res.data.movedCount === 1 ? "" : "s"}`
    );
    setSelectedCarryIds(new Set());
    await refreshForDate(seed.selectedDate);
  }

  const isTomorrow = seed.selectedDate === seed.defaultTomorrowDate;

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Tomorrow&apos;s Focus
            </h2>
            {isTomorrow && (
              <Badge variant="default" className="text-xs">
                Tomorrow
              </Badge>
            )}
            {isLoadingDate && (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose your top 3 priorities, set your intention, and line up tasks
            for{" "}
            <span className="font-medium text-foreground">
              {format(selectedDateObj, "EEEE, MMMM d, yyyy")}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-card p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Previous day"
              onClick={() =>
                void refreshForDate(addDaysToIsoDate(seed.selectedDate, -1))
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <Input
              aria-label="Select focus date"
              type="date"
              value={seed.selectedDate}
              onChange={(e) => {
                if (e.target.value) void refreshForDate(e.target.value);
              }}
              className="h-8 w-[145px] border-0 bg-transparent px-2 text-xs font-medium shadow-none focus-visible:ring-0"
            />

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Next day"
              onClick={() =>
                void refreshForDate(addDaysToIsoDate(seed.selectedDate, 1))
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {!isTomorrow && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshForDate(seed.defaultTomorrowDate)}
            >
              Jump to Tomorrow
            </Button>
          )}

          <Link
            href={`/end-note?date=${seed.selectedDate}`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "gap-1.5",
            })}
          >
            <NotebookPen className="h-3.5 w-3.5" />
            END Note
          </Link>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Intention + Top 3 Priorities + Additional Tasks */}
        <div className="space-y-6 min-w-0">
          {/* Intention / Note for Tomorrow */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Compass className="h-4 w-4 text-primary" />
                    Intention for {format(selectedDateObj, "MMM d")}
                  </CardTitle>
                  <CardDescription>
                    A short guiding note or theme to anchor your day before it
                    begins.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSavingIntention}
                  onClick={handleSaveIntention}
                  className="gap-1.5 shrink-0"
                >
                  {isSavingIntention && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save note
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <textarea
                rows={2}
                value={intentionNote}
                onChange={(e) => setIntentionNote(e.target.value)}
                placeholder="e.g. Ship the auth refactor before noon and protect 2 hours for deep work..."
                maxLength={2000}
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 resize-y"
              />
            </CardContent>
          </Card>

          {/* Top 3 Priorities (Visually Prominent) */}
          <Card className="border-primary/35 bg-gradient-to-br from-primary/[0.04] via-card to-card shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Target className="h-5 w-5 text-primary" />
                    Top 3 Priorities
                  </CardTitle>
                  <CardDescription>
                    Your highest-leverage outcomes for{" "}
                    {format(selectedDateObj, "EEEE, MMM d")}. Reorder them by
                    importance.
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    seed.topPriorities.length === 3 ? "default" : "secondary"
                  }
                  className="tabular-nums"
                >
                  {seed.topPriorities.length} / 3 Set
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {seed.topPriorities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-primary/30 bg-background/60 p-6 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-primary/70" />
                  <p className="mt-2 text-sm font-medium text-foreground">
                    No Top 3 priorities set yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Add a new priority below, promote an additional task, or
                    pick from your existing tasks.
                  </p>
                </div>
              ) : (
                seed.topPriorities.map((item, idx) => {
                  const pMeta = PRIORITY_BADGE_MAP[item.priority];
                  const isBusy = busyId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-card p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-foreground leading-snug">
                              {item.title}
                            </p>
                            <Badge
                              variant="outline"
                              className={cn("text-[10px]", pMeta.className)}
                            >
                              {pMeta.label}
                            </Badge>
                            {item.carriedFromActivityId && (
                              <Badge variant="outline" className="text-[10px]">
                                Carried forward
                              </Badge>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={idx === 0 || isBusy}
                          aria-label="Move priority up"
                          onClick={() => void handleMovePriority(idx, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={
                            idx === seed.topPriorities.length - 1 || isBusy
                          }
                          aria-label="Move priority down"
                          onClick={() => void handleMovePriority(idx, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleToggleFocus(item, false)}
                          className="h-7 px-2 text-xs text-muted-foreground"
                          title="Move to Additional Tasks"
                        >
                          Demote
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isBusy}
                          aria-label="Edit priority"
                          onClick={() => openEditDialog(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isBusy}
                          aria-label="Reschedule priority"
                          onClick={() => openRescheduleDialog(item)}
                        >
                          <Calendar className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isBusy}
                          aria-label="Remove priority"
                          onClick={() => void handleRemoveActivity(item)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Add New Task + Additional Tasks Section */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Additional Tasks &amp; Activities
                  </CardTitle>
                  <CardDescription>
                    Secondary tasks scheduled for{" "}
                    {format(selectedDateObj, "MMM d")}. Promote up to 3 into
                    your Top Priorities.
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="tabular-nums">
                  {seed.additionalTasks.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Inline Create Task Form */}
              <form
                onSubmit={handleCreateTask}
                className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Add a new task for this day..."
                    maxLength={200}
                    disabled={isCreatingTask}
                    className="flex-1 bg-background"
                  />
                  <select
                    aria-label="Task priority"
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as ActivityPriority)
                    }
                    disabled={isCreatingTask}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <option value="high">High priority</option>
                    <option value="medium">Medium priority</option>
                    <option value="low">Low priority</option>
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isCreatingTask || !newTitle.trim()}
                    className="gap-1.5 h-9"
                  >
                    {isCreatingTask ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add Task
                  </Button>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Input
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Optional notes or context..."
                    maxLength={500}
                    disabled={isCreatingTask}
                    className="h-8 bg-background text-xs sm:max-w-md"
                  />
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newIsFocus}
                      disabled={
                        isCreatingTask || seed.topPriorities.length >= 3
                      }
                      onChange={(e) => setNewIsFocus(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-input accent-primary"
                    />
                    <span>
                      Add as Top 3 Priority{" "}
                      {seed.topPriorities.length >= 3 ? "(3/3 full)" : ""}
                    </span>
                  </label>
                </div>
              </form>

              {seed.additionalTasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No additional tasks scheduled for{" "}
                  {format(selectedDateObj, "MMMM d")}.
                </p>
              ) : (
                <div className="space-y-2">
                  {seed.additionalTasks.map((item) => {
                    const pMeta = PRIORITY_BADGE_MAP[item.priority];
                    const isBusy = busyId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-medium text-foreground">
                              {item.title}
                            </p>
                            <Badge
                              variant="outline"
                              className={cn("text-[10px]", pMeta.className)}
                            >
                              {pMeta.label}
                            </Badge>
                            {item.carriedFromActivityId && (
                              <Badge variant="outline" className="text-[10px]">
                                Carried forward
                              </Badge>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {item.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy || seed.topPriorities.length >= 3}
                            onClick={() => void handleToggleFocus(item, true)}
                            className="h-7 gap-1 px-2 text-xs"
                          >
                            <Star className="h-3 w-3 text-warning" />
                            Top 3
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isBusy}
                            aria-label="Edit task"
                            onClick={() => openEditDialog(item)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isBusy}
                            aria-label="Reschedule task"
                            onClick={() => openRescheduleDialog(item)}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isBusy}
                            aria-label="Remove task"
                            onClick={() => void handleRemoveActivity(item)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Carry Forward from Today + Existing Tasks Pool */}
        <aside className="space-y-6">
          {/* Carry Forward Unfinished Tasks from Today */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarArrowUp className="h-4 w-4 text-primary" />
                Carry Forward from Today
              </CardTitle>
              <CardDescription>
                Move unfinished tasks from today&apos;s END Note into{" "}
                {format(selectedDateObj, "MMM d")} without duplicating tasks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {seed.todayPendingActivities.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No pending tasks in today&apos;s END Note.
                </p>
              ) : (
                <>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {seed.todayPendingActivities.map((act) => {
                      const alreadyPlanned =
                        Boolean(act.taskId) &&
                        carriedTaskIdSet.has(act.taskId as string);
                      const checked = selectedCarryIds.has(act.id);

                      return (
                        <label
                          key={act.id}
                          className={cn(
                            "flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors",
                            alreadyPlanned
                              ? "border-border/60 bg-muted/30 opacity-70 cursor-default"
                              : "border-border bg-card hover:border-primary/40 cursor-pointer"
                          )}
                        >
                          <input
                            type="checkbox"
                            disabled={alreadyPlanned || isCarryingForward}
                            checked={checked}
                            onChange={(e) => {
                              setSelectedCarryIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(act.id);
                                else next.delete(act.id);
                                return next;
                              });
                            }}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-input accent-primary"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground truncate">
                              {act.title}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px]",
                                  PRIORITY_BADGE_MAP[act.priority].className
                                )}
                              >
                                {PRIORITY_BADGE_MAP[act.priority].label}
                              </Badge>
                              {alreadyPlanned && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-success">
                                  <Check className="h-3 w-3" />
                                  Already planned
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      selectedCarryIds.size === 0 ||
                      isCarryingForward ||
                      seed.selectedDate <= seed.todayDate
                    }
                    onClick={handleCarryForwardSelected}
                    className="w-full gap-1.5"
                  >
                    {isCarryingForward ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                    Carry Forward Selected ({selectedCarryIds.size})
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Select Existing Tasks */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Existing Tasks</CardTitle>
              <CardDescription>
                Assign active tasks from your backlog to{" "}
                {format(selectedDateObj, "MMM d")}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="Search existing tasks..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              {filteredPool.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No unscheduled active tasks found.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {filteredPool.map((task) => {
                    const isBusy = busyId === task.id;
                    return (
                      <div
                        key={task.id}
                        className="rounded-lg border border-border bg-card p-2.5 text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-foreground leading-snug">
                            {task.title}
                          </p>
                          <Badge
                            variant="outline"
                            className={cn(
                              "shrink-0 text-[10px]",
                              PRIORITY_BADGE_MAP[task.priority].className
                            )}
                          >
                            {PRIORITY_BADGE_MAP[task.priority].label}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            Scheduled: {task.currentScheduledDate}
                          </span>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={
                                isBusy || seed.topPriorities.length >= 3
                              }
                              onClick={() =>
                                void handleAssignExisting(task, true)
                              }
                              className="h-6 px-2 text-[11px]"
                            >
                              + Top 3
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void handleAssignExisting(task, false)
                              }
                              className="h-6 px-2 text-[11px]"
                            >
                              + Plan
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Edit Task Dialog */}
      <Dialog
        open={Boolean(editingActivity)}
        onOpenChange={(open) => {
          if (!open) setEditingActivity(null);
        }}
      >
        <DialogContent className="sm:max-w-md p-5">
          <DialogHeader>
            <DialogTitle>Edit Planned Task</DialogTitle>
            <DialogDescription>
              Updates stay synchronized with your canonical tasks and END Note.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tf-edit-title">Title</Label>
              <Input
                id="tf-edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-edit-notes">Notes</Label>
              <textarea
                id="tf-edit-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-edit-priority">Priority</Label>
              <select
                id="tf-edit-priority"
                value={editPriority}
                onChange={(e) =>
                  setEditPriority(e.target.value as ActivityPriority)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingActivity(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSavingEdit}>
                {isSavingEdit && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleActivity)}
        onOpenChange={(open) => {
          if (!open) setRescheduleActivity(null);
        }}
      >
        <DialogContent className="sm:max-w-sm p-5">
          <DialogHeader>
            <DialogTitle>Reschedule Task</DialogTitle>
            <DialogDescription>
              Move &ldquo;{rescheduleActivity?.title}&rdquo; to another date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmReschedule} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tf-reschedule-date">New Date</Label>
              <Input
                id="tf-reschedule-date"
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRescheduleActivity(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isRescheduling}>
                {isRescheduling && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                Move Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
