"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  ArrowUpRight,
  Ban,
  CalendarArrowUp,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  Compass,
  GraduationCap,
  History,
  Hourglass,
  ListTodo,
  MessageSquareMore,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Repeat,
  Search,
  Star,
  Timer,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { RoutableTaskTarget } from "@/components/shared/task-route-dialog";
import { TaskStatusDropdown } from "@/components/shared/task-status-dropdown";

const TaskHistoryDialog = dynamic(
  () =>
    import("@/components/end-note/task-history-dialog").then(
      (mod) => mod.TaskHistoryDialog
    ),
  { ssr: false }
);
const ToolVaultDialog = dynamic(
  () =>
    import("@/components/learning/tool-vault-dialog").then(
      (mod) => mod.ToolVaultDialog
    ),
  { ssr: false }
);
const TaskRouteDialog = dynamic(
  () =>
    import("@/components/shared/task-route-dialog").then(
      (mod) => mod.TaskRouteDialog
    ),
  { ssr: false }
);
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createUnifiedTaskAction,
  deleteUnifiedTaskAction,
  updateUnifiedTaskAction,
  type RouteTaskOutcome,
} from "@/lib/actions/tasks";
import { cn } from "@/lib/utils";
import {
  classifyTaskHubTab,
  computeCompletionLeadTimeLabel,
  computeTasksHubCounts,
  formatTaskTimestamp,
} from "@/lib/utils/tasks-hub";
import type {
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";
import {
  TASK_HUB_TABS,
  TASK_HUB_TAB_LABELS,
  type TaskHubTab,
  type TasksHubSeed,
  type UnifiedItemKind,
  type UnifiedTaskRecord,
} from "@/types/tasks";

type SortOption =
  | "completed_desc"
  | "created_desc"
  | "scheduled_desc"
  | "most_postponed";

const PRIORITY_STYLE: Record<ActivityPriority, string> = {
  high: "border-warning/40 bg-warning/10 text-warning",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-border bg-muted text-muted-foreground",
};

const LEARNING_ALLOWED_STATUSES: readonly ActivityStatus[] = [
  "not_started",
  "in_progress",
  "on_hold",
  "completed",
];

const TAB_CONFIG: Record<
  TaskHubTab,
  {
    icon: React.ComponentType<{ className?: string }>;
    emptyTitle: string;
    emptyDescription: string;
    accentClass: string;
  }
> = {
  completed: {
    icon: CheckCircle2,
    emptyTitle: "No completed items yet",
    emptyDescription:
      "Whenever you finish a task or learning topic, it moves here automatically with its creation and completion timestamps.",
    accentClass: "text-success border-success/30 bg-success/8",
  },
  not_started: {
    icon: CircleDashed,
    emptyTitle: "Nothing in Not Started",
    emptyDescription:
      "Tasks marked Not Started and newly created Learning Topics labeled Not Started appear together here.",
    accentClass: "text-muted-foreground border-border bg-muted/50",
  },
  pending: {
    icon: Clock,
    emptyTitle: "No pending tasks",
    emptyDescription:
      "All caught up! Add a new task above whenever you're ready to plan ahead.",
    accentClass: "text-foreground border-border bg-muted/50",
  },
  in_progress: {
    icon: PlayCircle,
    emptyTitle: "Nothing marked In Progress",
    emptyDescription:
      "Switch any active task or learning topic to In Progress when you start working on it.",
    accentClass: "text-primary border-primary/30 bg-primary/8",
  },
  on_hold: {
    icon: PauseCircle,
    emptyTitle: "Nothing On Hold",
    emptyDescription:
      "Tasks or learning topics you pause intentionally stay organized here until you're ready to resume.",
    accentClass:
      "text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/8",
  },
  blocked: {
    icon: MessageSquareMore,
    emptyTitle: "No tasks pending response",
    emptyDescription:
      "Mark tasks as Pending Response when you're waiting on a reply, approval, or external dependency.",
    accentClass:
      "text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/8",
  },
  postponed: {
    icon: CalendarArrowUp,
    emptyTitle: "No postponed tasks",
    emptyDescription:
      "Tasks moved to a future date or marked Postponed appear here with their full postponement history.",
    accentClass: "text-warning border-warning/30 bg-warning/8",
  },
  cancelled: {
    icon: Ban,
    emptyTitle: "No cancelled tasks",
    emptyDescription:
      "Tasks you intentionally drop or cancel are archived here for future reference.",
    accentClass: "text-muted-foreground border-border bg-muted/40",
  },
};

function toDialogActivityRecord(item: UnifiedTaskRecord): DailyActivityRecord {
  return {
    id: item.activityId ?? item.id,
    dailyNoteId: item.dailyNoteId ?? "",
    taskId: item.taskId,
    recurrenceRuleId: item.recurrenceRuleId,
    occurrenceKey: null,
    carriedFromActivityId: null,
    title: item.title,
    notes: item.notes,
    activityKind: item.activityKind,
    sectionKey: item.activityKind === "planned" ? "todays_plan" : "unplanned",
    scheduledDate: item.scheduledDate,
    priority: item.priority,
    status: item.status,
    isFocus: item.isFocus,
    sortOrder: 0,
    completedAt: item.completedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    originalScheduledDate: item.originalScheduledDate,
    postponementCount: item.postponementCount,
  };
}

export function TasksHubDashboard({
  seed,
  initialTab = "completed",
  highlightId = null,
}: {
  seed: TasksHubSeed;
  initialTab?: TaskHubTab;
  highlightId?: string | null;
}) {
  const router = useRouter();
  const [items, setItems] = useState<UnifiedTaskRecord[]>(seed.items);
  const [prevSeedItems, setPrevSeedItems] = useState<UnifiedTaskRecord[]>(
    seed.items
  );
  if (prevSeedItems !== seed.items) {
    setPrevSeedItems(seed.items);
    setItems(seed.items);
  }
  const [activeTab, setActiveTab] = useState<TaskHubTab>(initialTab);
  const [sourceFilter, setSourceFilter] = useState<"all" | UnifiedItemKind>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>(
    initialTab === "completed" ? "completed_desc" : "scheduled_desc"
  );

  // Quick Add state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState<ActivityPriority>("medium");
  const [quickDate, setQuickDate] = useState(seed.todayDate);
  const [isMutating, setIsMutating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftPriority, setDraftPriority] = useState<ActivityPriority>("medium");

  // Dialogs
  const [postponeTarget, setPostponeTarget] =
    useState<UnifiedTaskRecord | null>(null);
  const [historyTarget, setHistoryTarget] =
    useState<UnifiedTaskRecord | null>(null);
  const [vaultDialogOpen, setVaultDialogOpen] = useState(false);

  const sourceScopedItems = useMemo(() => {
    if (sourceFilter === "all") return items;
    return items.filter((i) => i.itemKind === sourceFilter);
  }, [items, sourceFilter]);

  const sourceBreakdown = useMemo(() => {
    let tasksCount = 0;
    let learningCount = 0;
    for (const item of items) {
      if (item.itemKind === "learning_topic") learningCount += 1;
      else tasksCount += 1;
    }
    return { all: items.length, task: tasksCount, learning_topic: learningCount };
  }, [items]);

  const counts = useMemo(
    () => computeTasksHubCounts(sourceScopedItems, seed.todayDate),
    [sourceScopedItems, seed.todayDate]
  );

  function handleTabChange(nextValue: string) {
    const tab = nextValue as TaskHubTab;
    setActiveTab(tab);
    if (tab === "completed" && sortBy === "scheduled_desc") {
      setSortBy("completed_desc");
    } else if (tab !== "completed" && sortBy === "completed_desc") {
      setSortBy("scheduled_desc");
    }
    const url = `/tasks?tab=${tab}`;
    window.history.replaceState(null, "", url);
  }

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sourceScopedItems.filter((item) => {
      const itemTab = classifyTaskHubTab(item, seed.todayDate);
      if (itemTab !== activeTab) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      if (kindFilter !== "all" && item.activityKind !== kindFilter) {
        return false;
      }
      const anchorDate =
        activeTab === "completed" && item.completedAt
          ? item.completedAt.slice(0, 10)
          : item.scheduledDate;
      if (fromDate && anchorDate < fromDate) return false;
      if (toDate && anchorDate > toDate) return false;
      if (q) {
        const haystack =
          `${item.title} ${item.notes} ${item.category ?? ""} ${item.scheduledDate}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "completed_desc") {
        const compA = a.completedAt ?? a.updatedAt;
        const compB = b.completedAt ?? b.updatedAt;
        return compB.localeCompare(compA);
      }
      if (sortBy === "created_desc") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === "most_postponed") {
        if (b.postponementCount !== a.postponementCount) {
          return b.postponementCount - a.postponementCount;
        }
        return b.scheduledDate.localeCompare(a.scheduledDate);
      }
      // scheduled_desc
      if (b.scheduledDate !== a.scheduledDate) {
        return b.scheduledDate.localeCompare(a.scheduledDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [
    sourceScopedItems,
    activeTab,
    seed.todayDate,
    priorityFilter,
    kindFilter,
    fromDate,
    toDate,
    searchQuery,
    sortBy,
  ]);

  const hasFilters = Boolean(
    searchQuery.trim() ||
      priorityFilter !== "all" ||
      kindFilter !== "all" ||
      fromDate ||
      toDate
  );

  function clearFilters() {
    setSearchQuery("");
    setPriorityFilter("all");
    setKindFilter("all");
    setFromDate("");
    setToDate("");
  }

  async function handleQuickAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;

    setIsMutating(true);
    const res = await createUnifiedTaskAction({
      scheduledDate: quickDate || seed.todayDate,
      title: trimmed,
      priority: quickPriority,
    });
    setIsMutating(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Unable to create task.");
      return;
    }

    setItems((prev) => [res.data!, ...prev]);
    setQuickTitle("");
    if (activeTab !== "pending") {
      handleTabChange("pending");
    }
    toast.success("Task added to Pending");
  }

  async function handleStatusChange(
    item: UnifiedTaskRecord,
    nextStatus: ActivityStatus
  ) {
    const previous = items;
    const nowIso = new Date().toISOString();
    const nextCompletedAt = nextStatus === "completed" ? nowIso : null;

    setItems((prev) =>
      prev.map((curr) =>
        curr.id === item.id
          ? {
              ...curr,
              status: nextStatus,
              completedAt: nextCompletedAt,
              updatedAt: nowIso,
            }
          : curr
      )
    );

    if (!seed.persistenceReady) {
      toast.success(`Moved to ${TASK_HUB_TAB_LABELS[nextStatus as TaskHubTab]}`);
      return;
    }

    const res = await updateUnifiedTaskAction({
      activityId: item.activityId,
      taskId: item.taskId,
      learningItemId: item.learningItemId,
      status: nextStatus,
    });

    if (!res.success) {
      setItems(previous);
      toast.error(res.error ?? "Unable to update task status.");
      return;
    }

    const destTab = classifyTaskHubTab(
      {
        status: nextStatus,
        postponementCount: item.postponementCount,
        scheduledDate: item.scheduledDate,
      },
      seed.todayDate
    );
    toast.success(`Task moved to ${TASK_HUB_TAB_LABELS[destTab]}`);
  }

  async function handleSaveEdit(
    e: React.FormEvent<HTMLFormElement>,
    item: UnifiedTaskRecord
  ) {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) return;

    const previous = items;
    const cleanedNotes = draftNotes.trim();

    setItems((prev) =>
      prev.map((curr) =>
        curr.id === item.id
          ? {
              ...curr,
              title: trimmed,
              notes: cleanedNotes,
              priority: draftPriority,
            }
          : curr
      )
    );
    setEditingId(null);

    if (!seed.persistenceReady) {
      toast.success("Task updated");
      return;
    }

    const res = await updateUnifiedTaskAction({
      activityId: item.activityId,
      taskId: item.taskId,
      learningItemId: item.learningItemId,
      title: trimmed,
      notes: cleanedNotes,
      priority: draftPriority,
    });

    if (!res.success) {
      setItems(previous);
      toast.error(res.error ?? "Unable to update task.");
    } else {
      toast.success("Task updated");
    }
  }

  async function handleDelete(item: UnifiedTaskRecord) {
    const previous = items;
    setItems((prev) => prev.filter((curr) => curr.id !== item.id));

    if (!seed.persistenceReady) {
      toast.success("Task removed");
      return;
    }

    const res = await deleteUnifiedTaskAction({
      activityId: item.activityId,
      taskId: item.taskId,
      learningItemId: item.learningItemId,
    });

    if (!res.success) {
      setItems(previous);
      toast.error(res.error ?? "Unable to delete task.");
    } else {
      toast.success("Task removed");
    }
  }

  function handleTaskRouted(
    outcome: RouteTaskOutcome,
    routedTask: RoutableTaskTarget
  ) {
    const nowIso = new Date().toISOString();
    if (outcome.removedFromTasks) {
      setItems((prev) => prev.filter((curr) => curr.id !== routedTask.id));
    } else if (
      (outcome.destination === "tomorrows_focus" ||
        outcome.destination === "reschedule") &&
      outcome.targetDate
    ) {
      const nextDate = outcome.targetDate;
      setItems((prev) =>
        prev.map((curr) =>
          curr.id === routedTask.id
            ? {
                ...curr,
                scheduledDate: nextDate,
                status: "pending",
                completedAt: null,
                isFocus:
                  outcome.destination === "tomorrows_focus"
                    ? true
                    : curr.isFocus,
                postponementCount: curr.postponementCount + 1,
                updatedAt: nowIso,
              }
            : curr
        )
      );
    } else if (outcome.destination === "park_status" && outcome.newStatus) {
      const nextStatus = outcome.newStatus;
      setItems((prev) =>
        prev.map((curr) =>
          curr.id === routedTask.id
            ? {
                ...curr,
                status: nextStatus,
                completedAt: null,
                updatedAt: nowIso,
              }
            : curr
        )
      );
    }
    setPostponeTarget(null);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Tasks
            </h2>
            <Badge variant="outline" className="text-xs font-normal">
              {counts.total} total
            </Badge>
            <Badge
              variant="outline"
              className="border-success/40 bg-success/10 text-xs text-success"
            >
              {counts.completed} completed
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Your single home for completed tasks (with creation &amp; completion
            timestamps), pending work, items awaiting response, postponed, and
            cancelled tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVaultDialogOpen(true)}
            className="h-9 gap-1.5"
          >
            <Wrench className="h-3.5 w-3.5 text-primary" />
            Save Tool / Repo
          </Button>

          <Link
            href="/learning?tab=vault"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary/40"
          >
            <Compass className="h-3.5 w-3.5 text-primary" />
            Tool Vault
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <Link
            href={`/end-note?date=${seed.todayDate}&tab=plan`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary/40"
          >
            Today&apos;s END Note
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {!seed.persistenceReady && (
        <Card className="border-warning/40 bg-warning/10">
          <CardContent className="flex items-start gap-3 p-4 text-xs">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div>
              <p className="font-medium text-foreground">
                Showing sample tasks (database not connected)
              </p>
              {seed.persistenceError && (
                <p className="mt-0.5 text-muted-foreground">
                  {seed.persistenceError}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Separate Source Option Switcher: All vs Tasks vs Learning Topics */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              key: "all",
              label: `All Items (${sourceBreakdown.all})`,
              icon: ListTodo,
            },
            {
              key: "task",
              label: `Tasks Only (${sourceBreakdown.task})`,
              icon: CheckCircle2,
            },
            {
              key: "learning_topic",
              label: `Learning Topics (${sourceBreakdown.learning_topic})`,
              icon: GraduationCap,
            },
          ] as const
        ).map(({ key, label, icon: OptionIcon }) => (
          <Button
            key={key}
            type="button"
            size="xs"
            variant={sourceFilter === key ? "default" : "outline"}
            onClick={() => setSourceFilter(key)}
            className="gap-1.5"
          >
            <OptionIcon className="h-3.5 w-3.5" />
            {label}
          </Button>
        ))}
      </div>

      {/* Summary KPI Cards (click any card to jump to its tab) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {TASK_HUB_TABS.map((tabKey) => {
          const cfg = TAB_CONFIG[tabKey];
          const Icon = cfg.icon;
          const isSelected = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => handleTabChange(tabKey)}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all",
                isSelected
                  ? "border-primary bg-primary/8 shadow-xs ring-1 ring-primary/30"
                  : "border-border/80 bg-card hover:border-primary/35"
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {TASK_HUB_TAB_LABELS[tabKey]}
                </span>
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    tabKey === "completed"
                      ? "text-success"
                      : tabKey === "in_progress"
                        ? "text-primary"
                        : tabKey === "blocked" || tabKey === "on_hold"
                          ? "text-amber-500"
                          : tabKey === "postponed"
                            ? "text-warning"
                            : "text-muted-foreground"
                  )}
                />
              </div>
              <span className="text-2xl font-semibold tabular-nums tracking-tight">
                {counts[tabKey]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Add Task */}
      <Card className="border-border/80 shadow-2xs">
        <CardContent className="p-3.5 sm:p-4">
          <form
            onSubmit={handleQuickAdd}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Quick add a new task..."
              className="flex-1"
              disabled={isMutating || !seed.persistenceReady}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label="Scheduled date"
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                className="h-9 w-[142px] text-xs"
                disabled={isMutating || !seed.persistenceReady}
              />
              <select
                aria-label="Priority"
                value={quickPriority}
                onChange={(e) =>
                  setQuickPriority(e.target.value as ActivityPriority)
                }
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={isMutating || !seed.persistenceReady}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <Button
                type="submit"
                size="sm"
                disabled={
                  isMutating || !quickTitle.trim() || !seed.persistenceReady
                }
                className="h-9 gap-1 shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Dedicated Status Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="space-y-4"
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {TASK_HUB_TABS.map((tabKey) => {
            const Icon = TAB_CONFIG[tabKey].icon;
            return (
              <TabsTrigger
                key={tabKey}
                value={tabKey}
                className="h-9 flex-none gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{TASK_HUB_TAB_LABELS[tabKey]}</span>
                <span className="ml-0.5 rounded-full bg-background/20 px-1.5 py-0.2 text-[11px] tabular-nums">
                  {counts[tabKey]}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* Shared Search & Filter Bar */}
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${TASK_HUB_TAB_LABELS[activeTab].toLowerCase()} tasks...`}
                  className="pl-9"
                />
              </div>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All priorities</option>
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>

              <select
                aria-label="Filter by kind"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Planned &amp; Unplanned</option>
                <option value="planned">Planned only</option>
                <option value="unplanned">Unplanned only</option>
              </select>

              <select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {activeTab === "completed" && (
                  <option value="completed_desc">
                    Sort: Recently completed
                  </option>
                )}
                <option value="created_desc">Sort: Recently created</option>
                <option value="scheduled_desc">Sort: Scheduled date</option>
                <option value="most_postponed">Sort: Most postponed</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">
                {activeTab === "completed"
                  ? "Completed date:"
                  : "Scheduled date:"}
              </span>
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 w-auto text-xs"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 w-auto text-xs"
              />
              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={clearFilters}
                  className="gap-1 text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear filters
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {TASK_HUB_TABS.map((tabKey) => {
          const tabInfo = TAB_CONFIG[tabKey];
          const TabIcon = tabInfo.icon;

          return (
            <TabsContent key={tabKey} value={tabKey} className="space-y-3">
              <Card className="border-border/80 shadow-2xs">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <ListTodo className="h-4 w-4 text-primary" />
                        {TASK_HUB_TAB_LABELS[tabKey]} Tasks (
                        {filteredItems.length})
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {tabKey === "completed"
                          ? "Complete record of every finished task, showing when it was created and when it was completed."
                          : tabKey === "blocked"
                            ? "Tasks waiting on someone's reply, external input, or follow-up."
                            : `Showing ${filteredItems.length} ${TASK_HUB_TAB_LABELS[tabKey].toLowerCase()} ${filteredItems.length === 1 ? "task" : "tasks"}.`}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 pt-0">
                  {filteredItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-8 text-center">
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-full border",
                          tabInfo.accentClass
                        )}
                      >
                        <TabIcon className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {hasFilters
                          ? "No tasks match your current filters"
                          : tabInfo.emptyTitle}
                      </p>
                      <p className="max-w-md text-xs text-muted-foreground">
                        {hasFilters
                          ? "Try clearing your search, priority, or date range filters."
                          : tabInfo.emptyDescription}
                      </p>
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const isCompleted = item.status === "completed";
                      const isCancelled = item.status === "cancelled";
                      const isLearning = item.itemKind === "learning_topic";
                      const isEditing = editingId === item.id;
                      const isHighlighted = Boolean(
                        highlightId &&
                          (highlightId === item.id ||
                            highlightId === item.taskId ||
                            highlightId === item.learningItemId)
                      );
                      const leadTime = isCompleted
                        ? computeCompletionLeadTimeLabel(
                            item.createdAt,
                            item.completedAt
                          )
                        : null;

                      if (isEditing) {
                        return (
                          <form
                            key={item.id}
                            onSubmit={(e) => void handleSaveEdit(e, item)}
                            className="space-y-2.5 rounded-xl border border-primary/40 bg-card p-3.5 shadow-2xs"
                          >
                            <Input
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              placeholder="Task title..."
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
                                  setDraftPriority(
                                    e.target.value as ActivityPriority
                                  )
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
                                  onClick={() => setEditingId(null)}
                                >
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

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "group flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/35",
                            isHighlighted &&
                              "ring-2 ring-primary ring-offset-2 ring-offset-background"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(
                                item,
                                isCompleted
                                  ? isLearning
                                    ? "not_started"
                                    : "pending"
                                  : "completed"
                              )
                            }
                            aria-label={
                              isCompleted
                                ? `Reopen "${item.title}" as pending`
                                : `Mark "${item.title}" as completed`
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

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  {item.isFocus && (
                                    <Star className="h-3.5 w-3.5 shrink-0 fill-warning text-warning" />
                                  )}
                                  <p
                                    className={cn(
                                      "text-sm font-medium leading-snug break-words",
                                      isCancelled &&
                                        "line-through text-muted-foreground"
                                    )}
                                  >
                                    {item.title}
                                  </p>
                                </div>
                                {item.notes && (
                                  <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                    {item.notes}
                                  </p>
                                )}
                              </div>

                              <TaskStatusDropdown
                                ariaLabel={`Status for ${item.title}`}
                                value={item.status}
                                allowedValues={
                                  isLearning
                                    ? LEARNING_ALLOWED_STATUSES
                                    : undefined
                                }
                                onChange={(nextStatus) =>
                                  void handleStatusChange(item, nextStatus)
                                }
                              />
                            </div>

                            {/* Created & Completed Timestamps Row */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-3 w-3 shrink-0 text-muted-foreground" />
                                <span>Created:</span>
                                <strong className="font-medium text-foreground">
                                  {formatTaskTimestamp(
                                    item.createdAt,
                                    seed.timezone
                                  )}
                                </strong>
                              </span>

                              {isCompleted && item.completedAt && (
                                <span className="inline-flex items-center gap-1 text-success">
                                  <CalendarCheck2 className="h-3 w-3 shrink-0" />
                                  <span>Completed:</span>
                                  <strong className="font-semibold">
                                    {formatTaskTimestamp(
                                      item.completedAt,
                                      seed.timezone
                                    )}
                                  </strong>
                                </span>
                              )}

                              {leadTime && (
                                <span className="inline-flex items-center gap-1 text-muted-foreground">
                                  <Timer className="h-3 w-3 shrink-0" />
                                  <span>{leadTime}</span>
                                </span>
                              )}

                              {!isCompleted && (
                                <span className="inline-flex items-center gap-1">
                                  <Hourglass className="h-3 w-3 shrink-0" />
                                  <span>Scheduled:</span>
                                  <strong className="font-medium text-foreground">
                                    {format(
                                      parseISO(item.scheduledDate),
                                      "MMM d, yyyy"
                                    )}
                                  </strong>
                                </span>
                              )}
                            </div>

                            {/* Badges & Actions */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.isFocus && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 gap-1 border-warning/40 bg-warning/10 px-1.5 text-[10px] text-warning"
                                  >
                                    <Star className="h-2.5 w-2.5 fill-current" />
                                    Top Focus
                                  </Badge>
                                )}

                                {isLearning && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 gap-1 border-primary/35 bg-primary/10 px-1.5 text-[10px] text-primary"
                                  >
                                    <GraduationCap className="h-2.5 w-2.5" />
                                    Learning Topic
                                  </Badge>
                                )}

                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "h-5 px-1.5 text-[10px] capitalize",
                                    PRIORITY_STYLE[item.priority]
                                  )}
                                >
                                  {item.priority}
                                </Badge>

                                {item.category && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 px-1.5 text-[10px] font-normal"
                                  >
                                    {item.category}
                                  </Badge>
                                )}

                                {item.recurrenceRuleId && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 gap-1 border-primary/35 bg-primary/10 px-1.5 text-[10px] text-primary"
                                  >
                                    <Repeat className="h-2.5 w-2.5" />
                                    Recurring
                                  </Badge>
                                )}

                                {item.originalScheduledDate !==
                                  item.scheduledDate && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 px-1.5 text-[10px] text-muted-foreground"
                                  >
                                    Orig:{" "}
                                    {format(
                                      parseISO(item.originalScheduledDate),
                                      "MMM d"
                                    )}
                                  </Badge>
                                )}

                                {item.postponementCount > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 border-warning/40 px-1.5 text-[10px] text-warning"
                                  >
                                    Postponed {item.postponementCount}&times;
                                  </Badge>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                {isLearning ? (
                                  <Link
                                    href={`/learning?item=${item.learningItemId}`}
                                    className="inline-flex h-7 items-center gap-0.5 rounded-md px-2 text-xs text-primary transition-colors hover:bg-primary/10"
                                    title="Open in Learning Workspace"
                                  >
                                    <span>Open Topic</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </Link>
                                ) : (
                                  <Link
                                    href={`/end-note?date=${item.scheduledDate}&tab=eod`}
                                    className="inline-flex h-7 items-center gap-0.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                    title="Open that day's END Note"
                                  >
                                    <span>Note</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </Link>
                                )}

                                {(item.taskId || item.activityId) && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setHistoryTarget(item)}
                                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                  >
                                    <History className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">
                                      History
                                    </span>
                                  </Button>
                                )}

                                {!isLearning && !isCompleted && !isCancelled && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    title="Move to Tomorrow's Focus, Learning, Milestone, Inbox, or another date"
                                    onClick={() => setPostponeTarget(item)}
                                    className="h-7 gap-1 px-2 text-xs text-primary hover:bg-primary/10 hover:text-primary"
                                  >
                                    <CalendarArrowUp className="h-3.5 w-3.5" />
                                    <span>Move / Route</span>
                                  </Button>
                                )}

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  title="Edit task"
                                  onClick={() => {
                                    setEditingId(item.id);
                                    setDraftTitle(item.title);
                                    setDraftNotes(item.notes);
                                    setDraftPriority(item.priority);
                                  }}
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  title="Delete task"
                                  onClick={() => void handleDelete(item)}
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>

      {postponeTarget && (
        <TaskRouteDialog
          key={`hub-route-${postponeTarget.id}`}
          task={{
            id: postponeTarget.id,
            activityId: postponeTarget.activityId,
            taskId: postponeTarget.taskId,
            title: postponeTarget.title,
            notes: postponeTarget.notes,
            priority: postponeTarget.priority,
            scheduledDate: postponeTarget.scheduledDate,
            postponementCount: postponeTarget.postponementCount,
          }}
          todayDate={seed.todayDate}
          domains={seed.domains}
          open={Boolean(postponeTarget)}
          onOpenChange={(open) => {
            if (!open) setPostponeTarget(null);
          }}
          onRouted={handleTaskRouted}
        />
      )}

      {historyTarget && (
        <TaskHistoryDialog
          key={`hub-history-${historyTarget.id}`}
          activity={toDialogActivityRecord(historyTarget)}
          open={Boolean(historyTarget)}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
        />
      )}

      {vaultDialogOpen && (
        <ToolVaultDialog
          key={`tasks-vault-${vaultDialogOpen}`}
          open={vaultDialogOpen}
          onOpenChange={setVaultDialogOpen}
          onSaved={() => {
            toast.info("View anytime in Learning -> Tool Vault", {
              action: {
                label: "Open Vault",
                onClick: () => router.push("/learning?tab=vault"),
              },
            });
          }}
        />
      )}
    </div>
  );
}
