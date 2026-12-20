"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format, getDayOfYear, parseISO } from "date-fns";
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import type { RoutableTaskTarget } from "@/components/shared/task-route-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createDashboardTaskAction,
  updateDailyActivityAction,
} from "@/lib/actions/end-note";
import type { RouteTaskOutcome } from "@/lib/actions/tasks";
import { getDayRatingOption } from "@/lib/constants/day-rating";
import { getSloganForDay } from "@/lib/constants/slogans";
import {
  buildWeeklyActivitySeries,
  computeDashboardMetrics,
  getActivityDatesSet,
  getTasksForDate,
} from "@/lib/utils/dashboard-metrics";
import { isActiveDailyTaskStatus } from "@/lib/utils/tasks-hub";
import type { CreateTaskInput } from "@/lib/validations/task";
import type {
  DashboardTask,
  DashboardTaskStatus,
  HomeDashboardSeed,
} from "@/types/dashboard";
import { CalendarPanel } from "./calendar-panel";
import { CompletionRing } from "./completion-ring";
import { RightInfoPanel } from "./right-info-panel";
import { StatsGrid } from "./stats-grid";
import { TaskCard } from "./task-card";

const TaskCreateDialog = dynamic(
  () => import("./task-create-dialog").then((mod) => mod.TaskCreateDialog),
  { ssr: false }
);
const TaskRouteDialog = dynamic(
  () =>
    import("@/components/shared/task-route-dialog").then(
      (mod) => mod.TaskRouteDialog
    ),
  { ssr: false }
);

export function HomeDashboard({
  seed,
  displayName,
  timezone,
  highlightTaskId = null,
}: {
  seed: HomeDashboardSeed;
  displayName: string;
  timezone: string;
  highlightTaskId?: string | null;
}) {
  const [tasks, setTasks] = useState<DashboardTask[]>(seed.tasks);
  const [prevSeedTasks, setPrevSeedTasks] = useState<DashboardTask[]>(
    seed.tasks
  );
  if (prevSeedTasks !== seed.tasks) {
    setPrevSeedTasks(seed.tasks);
    setTasks(seed.tasks);
  }
  const [selectedDate, setSelectedDate] = useState<string>(seed.initialDate);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [weekOffset, setWeekOffset] = useState<0 | -1>(0);
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [routeTarget, setRouteTarget] = useState<DashboardTask | null>(null);

  // Quick inline task bar state
  const [quickTitle, setQuickTitle] = useState<string>("");
  const [quickPriority, setQuickPriority] =
    useState<CreateTaskInput["priority"]>("medium");
  const [quickCategory, setQuickCategory] = useState<string>(
    seed.categories[0]?.name ?? "General"
  );

  const selectedDateObj = useMemo(
    () => parseISO(selectedDate),
    [selectedDate]
  );

  const slogan = useMemo(
    () => getSloganForDay(getDayOfYear(selectedDateObj)),
    [selectedDateObj]
  );

  const activityDates = useMemo(
    () => getActivityDatesSet(tasks, seed.dailyNotes),
    [tasks, seed.dailyNotes]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(tasks, selectedDate, seed.initialDate),
    [tasks, selectedDate, seed.initialDate]
  );

  const weeklyData = useMemo(
    () => buildWeeklyActivitySeries(tasks, selectedDate, weekOffset),
    [tasks, selectedDate, weekOffset]
  );

  const dateTasks = useMemo(
    () => getTasksForDate(tasks, selectedDate),
    [tasks, selectedDate]
  );

  const activeDateTasks = useMemo(
    () => dateTasks.filter((t) => isActiveDailyTaskStatus(t.status)),
    [dateTasks]
  );

  const completedDateCount = useMemo(
    () => dateTasks.filter((t) => t.status === "completed").length,
    [dateTasks]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of seed.categories) {
      counts[cat.name] = 0;
    }
    for (const task of activeDateTasks) {
      counts[task.category] = (counts[task.category] ?? 0) + 1;
    }
    return counts;
  }, [activeDateTasks, seed.categories]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return activeDateTasks.filter((task) => {
      const matchesCategory =
        selectedCategory === "all" || task.category === selectedCategory;
      const matchesQuery =
        !query ||
        task.title.toLowerCase().includes(query) ||
        (task.description?.toLowerCase().includes(query) ?? false);
      return matchesCategory && matchesQuery;
    });
  }, [activeDateTasks, searchQuery, selectedCategory]);

  const selectedNote = useMemo(
    () => seed.dailyNotes.find((note) => note.date === selectedDate),
    [seed.dailyNotes, selectedDate]
  );

  const recentNotes = useMemo(
    () =>
      seed.dailyNotes
        .filter(
          (n) =>
            n.date !== selectedDate &&
            (Boolean(n.title) || Boolean(n.summary) || n.activityCount > 0)
        )
        .slice(0, 3),
    [seed.dailyNotes, selectedDate]
  );

  const selectedPendingCount = useMemo(
    () =>
      dateTasks.filter(
        (t) => t.status === "pending" || t.status === "in_progress"
      ).length,
    [dateTasks]
  );

  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  async function addTask(input: CreateTaskInput) {
    const tempId = `task-${Date.now()}`;
    const newTask: DashboardTask = {
      id: tempId,
      title: input.title,
      description: input.description || undefined,
      priority: input.priority,
      category: input.category,
      status: "pending",
      scheduledDate: input.scheduledDate,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    if (input.scheduledDate !== selectedDate) {
      setSelectedDate(input.scheduledDate);
    }

    if (seed.persistenceReady) {
      const res = await createDashboardTaskAction({
        scheduledDate: input.scheduledDate,
        title: input.title,
        description: input.description,
        priority: input.priority,
        isFocus: input.category === "Deep Work",
      });
      if (res.success && res.data) {
        setTasks((prev) =>
          prev.map((t) => (t.id === tempId ? { ...t, id: res.data!.id } : t))
        );
        toast.success("Task saved");
      } else {
        setTasks((prev) => prev.filter((t) => t.id !== tempId));
        toast.error(res.error ?? "Unable to save task.");
      }
      return;
    }

    toast.success("Task added");
  }

  function handleQuickSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (trimmed.length < 2) {
      toast.error("Task title must be at least 2 characters.");
      return;
    }
    addTask({
      title: trimmed,
      priority: quickPriority,
      category: quickCategory,
      scheduledDate: selectedDate,
    });
    setQuickTitle("");
  }

  function handleToggleComplete(taskId: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const prevStatus = target.status;
    const nextStatus: DashboardTaskStatus =
      target.status === "completed" ? "pending" : "completed";

    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status: nextStatus,
              completedAt:
                nextStatus === "completed" ? new Date().toISOString() : undefined,
            }
          : task
      )
    );

    if (seed.persistenceReady && UUID_RE.test(taskId)) {
      void updateDailyActivityAction({
        activityId: taskId,
        status: nextStatus,
      });
    }

    if (nextStatus === "completed") {
      toast.success("Task completed · Moved to Completed Tasks", {
        action: {
          label: "Undo",
          onClick: () => handleStatusChange(taskId, prevStatus),
        },
      });
    }
  }

  function handleStatusChange(taskId: string, status: DashboardTaskStatus) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status,
              completedAt:
                status === "completed" ? new Date().toISOString() : undefined,
            }
          : task
      )
    );

    if (seed.persistenceReady && UUID_RE.test(taskId)) {
      void updateDailyActivityAction({
        activityId: taskId,
        status,
      });
    }

    if (status === "completed") {
      toast.success("Task completed · Moved to Completed Tasks");
    } else if (status === "on_hold") {
      toast.info("Task placed On Hold · Moved to Tasks Hub");
    } else if (status === "postponed") {
      toast.info("Task moved to Postponed Tasks");
    } else if (status === "cancelled") {
      toast.info("Task moved to Cancelled Tasks");
    }
  }

  function handleTaskRouted(
    outcome: RouteTaskOutcome,
    routedTask: RoutableTaskTarget
  ) {
    if (outcome.removedFromTasks) {
      setTasks((prev) => prev.filter((t) => t.id !== routedTask.id));
    } else if (outcome.destination === "park_status" && outcome.newStatus) {
      const nextStatus = outcome.newStatus as DashboardTaskStatus;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === routedTask.id
            ? { ...t, status: nextStatus, completedAt: undefined }
            : t
        )
      );
    } else if (
      (outcome.destination === "tomorrows_focus" ||
        outcome.destination === "reschedule") &&
      outcome.targetDate
    ) {
      const nextDate = outcome.targetDate;
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== routedTask.id) return t;
          if (nextDate === t.scheduledDate) {
            return {
              ...t,
              category:
                outcome.destination === "tomorrows_focus"
                  ? "Deep Work"
                  : t.category,
            };
          }
          return { ...t, status: "postponed", completedAt: undefined };
        })
      );
    }
    setRouteTarget(null);
  }

  return (
    <div className="space-y-6">
      {/* Welcome Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {format(parseISO(seed.initialDate), "EEEE, MMMM d, yyyy")} &middot;{" "}
            {timezone}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Make today count, {displayName}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 shrink-0 text-warning" />
            <span>{slogan}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/end-note?date=${selectedDate}`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "gap-1.5",
            })}
          >
            Open END Note
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add task
          </Button>
        </div>
      </div>

      {/* 3-Column Prototype Layout */}
      <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)_290px]">
        {/* A. Left Calendar & Categories */}
        <aside>
          <CalendarPanel
            selectedDate={selectedDate}
            todayDate={seed.initialDate}
            activityDates={activityDates}
            categories={seed.categories}
            selectedCategory={selectedCategory}
            categoryCounts={categoryCounts}
            onSelectDate={setSelectedDate}
            onSelectCategory={setSelectedCategory}
          />
        </aside>

        {/* B & C. Center Top Stats + Main Dashboard */}
        <div className="min-w-0 space-y-5">
          <StatsGrid metrics={metrics} />

          {/* Selected Date & Daily Progress */}
          <Card className="border-border shadow-2xs">
            <CardContent className="flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-tight">
                  {format(selectedDateObj, "EEEE, MMM d")}
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {metrics.todayTotal === 0
                    ? "Ready to plan this day? Add your first task below."
                    : `${metrics.todayCompleted} of ${metrics.todayTotal} tasks completed`}
                </p>
              </div>
              <CompletionRing percentage={metrics.todayCompletionRate} />
            </CardContent>
          </Card>

          {/* Task Manager */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="space-y-3 pb-3">
              {/* Search & Category Filter */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tasks for this date..."
                    className="pl-9"
                  />
                </div>
                <select
                  aria-label="Filter by category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All categories</option>
                  {seed.categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Task Creation Bar */}
              <form
                onSubmit={handleQuickSubmit}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <Input
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Quick add a task..."
                  className="flex-1"
                />
                <div className="flex gap-2">
                  <select
                    aria-label="New task priority"
                    value={quickPriority}
                    onChange={(e) =>
                      setQuickPriority(
                        e.target.value as CreateTaskInput["priority"]
                      )
                    }
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <select
                    aria-label="New task category"
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {seed.categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" size="sm" className="h-9 gap-1 shrink-0">
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
              </form>
            </CardHeader>

            <CardContent className="space-y-3">
              {filteredTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center">
                  <p className="text-sm font-medium">
                    {activeDateTasks.length === 0 && completedDateCount > 0
                      ? "All tasks for this date are completed!"
                      : "No active matching tasks"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeDateTasks.length === 0 && completedDateCount > 0
                      ? `${completedDateCount} completed ${completedDateCount === 1 ? "task is" : "tasks are"} stored in your Completed Tasks list.`
                      : dateTasks.length === 0
                        ? "No tasks scheduled for this date yet."
                        : "Try clearing your search or category filter."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredTasks.map((task) => (
                    <div
                      key={task.id}
                      className={
                        highlightTaskId && highlightTaskId === task.id
                          ? "rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background"
                          : undefined
                      }
                    >
                      <TaskCard
                        task={task}
                        onToggleComplete={handleToggleComplete}
                        onStatusChange={handleStatusChange}
                        onMoveClick={
                          seed.persistenceReady && UUID_RE.test(task.id)
                            ? setRouteTarget
                            : undefined
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Showing {filteredTasks.length} active{" "}
                    {filteredTasks.length === 1 ? "task" : "tasks"}
                  </span>
                  {completedDateCount > 0 && (
                    <Link
                      href="/tasks?tab=completed"
                      className="inline-flex items-center gap-1 font-medium text-success hover:underline"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {completedDateCount} completed &middot; View all
                    </Link>
                  )}
                </div>
                <Link
                  href={`/end-note?date=${selectedDate}&tab=plan`}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Open full daily plan
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* End of Day Note Integration */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <NotebookPen className="h-4 w-4 text-primary" />
                    END Note &middot; {format(selectedDateObj, "MMM d")}
                  </CardTitle>
                  <Badge
                    variant={
                      selectedNote?.lifecycleStatus === "reviewed"
                        ? "default"
                        : "secondary"
                    }
                    className="text-[10px] capitalize"
                  >
                    {selectedNote?.lifecycleStatus
                      ? selectedNote.lifecycleStatus.replace("_", " ")
                      : "Not started"}
                  </Badge>
                  {selectedNote?.mood && (
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {selectedNote.mood}
                    </Badge>
                  )}
                  {(() => {
                    const ratingOpt = getDayRatingOption(selectedNote?.dayRating);
                    return ratingOpt ? (
                      <Badge variant="outline" className="gap-1 text-[10px]">
                        <span>{ratingOpt.emoji}</span>
                        <span>{ratingOpt.label}</span>
                      </Badge>
                    ) : null;
                  })()}
                </div>
                <CardDescription>
                  {metrics.todayCompleted} completed &middot;{" "}
                  {selectedPendingCount} pending
                  {selectedNote?.unplannedCount
                    ? ` · ${selectedNote.unplannedCount} unplanned`
                    : ""}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href="/end-note?tab=all"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: "gap-1.5",
                  })}
                >
                  <Archive className="h-3.5 w-3.5" />
                  All Notes
                </Link>
                <Link
                  href={`/end-note?date=${selectedDate}&tab=eod`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "gap-1",
                  })}
                >
                  {selectedNote ? "Continue note" : "Start today's note"}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5 text-sm">
                {selectedNote && (selectedNote.title || selectedNote.summary) ? (
                  <div className="space-y-1">
                    {selectedNote.title && (
                      <p className="font-medium text-foreground">
                        {selectedNote.title}
                      </p>
                    )}
                    {selectedNote.summary && (
                      <p className="text-muted-foreground line-clamp-2">
                        {selectedNote.summary}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No diary reflection recorded for{" "}
                    {format(selectedDateObj, "MMMM d")} yet.
                  </p>
                )}
              </div>

              {recentNotes.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Recent END Notes
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {recentNotes.map((note) => (
                      <Link
                        key={note.date}
                        href={`/end-note?date=${note.date}&tab=eod`}
                        className="group rounded-lg border border-border/70 bg-card p-2.5 text-xs transition-colors hover:border-primary/40"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-primary">
                            {format(parseISO(note.date), "MMM d")}
                          </span>
                          {(() => {
                            const ratingOpt = getDayRatingOption(note.dayRating);
                            return ratingOpt ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                <span>{ratingOpt.emoji}</span>
                                <span>{ratingOpt.value}/5</span>
                              </span>
                            ) : null;
                          })()}
                        </div>
                        <p className="mt-1 truncate font-medium text-foreground group-hover:text-primary">
                          {note.title || "Daily reflection"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {note.completedCount ?? 0}/{note.activityCount} done
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* D. Right Information Panel */}
        <aside>
          <RightInfoPanel
            metrics={metrics}
            weeklyData={weeklyData}
            weekOffset={weekOffset}
            quickTips={seed.quickTips}
            inboxSummary={seed.inboxSummary}
            tomorrowsFocus={seed.tomorrowsFocus}
            onWeekOffsetChange={setWeekOffset}
          />
        </aside>
      </div>

      {/* Task Creation Modal */}
      {isCreateOpen && (
        <TaskCreateDialog
          open={isCreateOpen}
          defaultDate={selectedDate}
          categories={seed.categories}
          onOpenChange={setIsCreateOpen}
          onCreateTask={addTask}
        />
      )}

      {/* Task Route / Postpone Modal */}
      {routeTarget && (
        <TaskRouteDialog
          key={`home-route-${routeTarget.id}`}
          task={{
            id: routeTarget.id,
            activityId: routeTarget.id,
            title: routeTarget.title,
            notes: routeTarget.description,
            priority: routeTarget.priority,
            scheduledDate: routeTarget.scheduledDate,
          }}
          todayDate={seed.initialDate}
          domains={seed.domains ?? []}
          open={Boolean(routeTarget)}
          onOpenChange={(open) => {
            if (!open) setRouteTarget(null);
          }}
          onRouted={handleTaskRouted}
        />
      )}
    </div>
  );
}
