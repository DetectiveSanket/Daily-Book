"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  Plus,
  Search,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { CompletionRing } from "@/components/dashboard/completion-ring";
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
  archiveMilestoneAction,
  deleteMilestoneAction,
  restoreMilestoneAction,
  updateMilestoneStatusAction,
} from "@/lib/actions/milestones";
import { getCategoryBreadcrumb } from "@/lib/utils/learning-metrics";
import {
  buildMilestoneProgressHistory,
  computeMilestoneDashboardStats,
  computeMilestoneProgress,
  getOverdueMilestones,
  getRecentlyCompletedMilestones,
  getUpcomingDeadlineMilestones,
} from "@/lib/utils/milestone-metrics";
import type { LearningItemRecord, LearningStatus } from "@/types/learning";
import type {
  MilestoneLinkedLearningItem,
  MilestoneLinkedTask,
  MilestonePriority,
  MilestoneRecord,
  MilestoneStatus,
  MilestoneTaskOption,
  MilestoneWorkspaceSeed,
} from "@/types/milestones";
import { MilestoneCard } from "./milestone-card";
import dynamic from "next/dynamic";
import { MILESTONE_STATUS_OPTIONS } from "./milestone-constants";

const MilestoneDetailDialog = dynamic(
  () =>
    import("./milestone-detail-dialog").then(
      (mod) => mod.MilestoneDetailDialog
    ),
  { ssr: false }
);
const MilestoneDialog = dynamic(
  () => import("./milestone-dialog").then((mod) => mod.MilestoneDialog),
  { ssr: false }
);

type MilestoneTab =
  | "active"
  | "deadlines"
  | "completed"
  | "history"
  | "archived";
type MilestoneSort = "target_date" | "progress_desc" | "priority" | "updated";

const PRIORITY_RANK: Record<MilestonePriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function MilestonesDashboard({
  seed,
  initialMilestoneId = null,
}: {
  seed: MilestoneWorkspaceSeed;
  initialMilestoneId?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<MilestoneTab>("active");
  const [milestones, setMilestones] = useState<MilestoneRecord[]>(
    seed.milestones
  );
  const [archivedMilestones, setArchivedMilestones] = useState<
    MilestoneRecord[]
  >(seed.archivedMilestones);
  const [linkedTasks, setLinkedTasks] = useState<MilestoneLinkedTask[]>(
    seed.linkedTasks
  );
  const [linkedLearningItems, setLinkedLearningItems] = useState<
    MilestoneLinkedLearningItem[]
  >(seed.linkedLearningItems);
  const [availableTasks, setAvailableTasks] = useState<MilestoneTaskOption[]>(
    seed.availableTasks
  );
  const [availableLearningItems, setAvailableLearningItems] = useState<
    LearningItemRecord[]
  >(seed.availableLearningItems);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<MilestoneSort>("target_date");

  const [createEditOpen, setCreateEditOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] =
    useState<MilestoneRecord | null>(null);
  const [detailMilestoneId, setDetailMilestoneId] = useState<string | null>(
    () => {
      if (!initialMilestoneId) return null;
      const exists =
        seed.milestones.some((m) => m.id === initialMilestoneId) ||
        seed.archivedMilestones.some((m) => m.id === initialMilestoneId);
      return exists ? initialMilestoneId : null;
    }
  );

  const domainById = useMemo(
    () => new Map(seed.domains.map((d) => [d.id, d])),
    [seed.domains]
  );

  const stats = useMemo(
    () =>
      computeMilestoneDashboardStats(
        milestones,
        linkedTasks,
        linkedLearningItems,
        archivedMilestones,
        seed.todayDate
      ),
    [
      milestones,
      linkedTasks,
      linkedLearningItems,
      archivedMilestones,
      seed.todayDate,
    ]
  );

  const progressById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeMilestoneProgress>>();
    for (const m of [...milestones, ...archivedMilestones]) {
      map.set(
        m.id,
        computeMilestoneProgress(
          m,
          linkedTasks,
          linkedLearningItems,
          seed.todayDate
        )
      );
    }
    return map;
  }, [
    milestones,
    archivedMilestones,
    linkedTasks,
    linkedLearningItems,
    seed.todayDate,
  ]);

  const overdueMilestones = useMemo(
    () =>
      getOverdueMilestones(
        milestones,
        linkedTasks,
        linkedLearningItems,
        seed.todayDate
      ),
    [milestones, linkedTasks, linkedLearningItems, seed.todayDate]
  );

  const upcomingMilestones = useMemo(
    () =>
      getUpcomingDeadlineMilestones(
        milestones,
        linkedTasks,
        linkedLearningItems,
        seed.todayDate
      ),
    [milestones, linkedTasks, linkedLearningItems, seed.todayDate]
  );

  const recentlyCompletedMilestones = useMemo(
    () => getRecentlyCompletedMilestones(milestones, 20),
    [milestones]
  );

  const allHistoryEvents = useMemo(
    () =>
      buildMilestoneProgressHistory(
        milestones,
        linkedTasks,
        linkedLearningItems
      ),
    [milestones, linkedTasks, linkedLearningItems]
  );

  const filteredMilestones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = milestones.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (priorityFilter !== "all" && m.priority !== priorityFilter)
        return false;
      if (domainFilter !== "all") {
        if (domainFilter === "unassigned" && m.domainId !== null) return false;
        if (domainFilter !== "unassigned" && m.domainId !== domainFilter)
          return false;
      }
      if (q) {
        const hay = `${m.title} ${m.description} ${m.progressNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "target_date") {
        if (a.targetDate && b.targetDate) {
          return a.targetDate.localeCompare(b.targetDate);
        }
        if (a.targetDate) return -1;
        if (b.targetDate) return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortBy === "progress_desc") {
        const pa = progressById.get(a.id)?.completionPercentage ?? 0;
        const pb = progressById.get(b.id)?.completionPercentage ?? 0;
        return pb - pa || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortBy === "priority") {
        return (
          PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
          b.updatedAt.localeCompare(a.updatedAt)
        );
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [
    milestones,
    searchQuery,
    statusFilter,
    priorityFilter,
    domainFilter,
    sortBy,
    progressById,
  ]);

  const detailMilestone = useMemo(
    () =>
      [...milestones, ...archivedMilestones].find(
        (m) => m.id === detailMilestoneId
      ) ?? null,
    [milestones, archivedMilestones, detailMilestoneId]
  );

  const handleOpenCreate = () => {
    setEditingMilestone(null);
    setCreateEditOpen(true);
  };

  const handleOpenEdit = (milestone: MilestoneRecord) => {
    setEditingMilestone(milestone);
    setCreateEditOpen(true);
  };

  const handleSavedMilestone = (saved: MilestoneRecord, isEdit: boolean) => {
    if (isEdit) {
      setMilestones((prev) => prev.map((m) => (m.id === saved.id ? saved : m)));
      setArchivedMilestones((prev) =>
        prev.map((m) => (m.id === saved.id ? saved : m))
      );
    } else {
      setMilestones((prev) => [saved, ...prev]);
    }
  };

  const handleQuickStatusChange = async (
    milestoneId: string,
    status: MilestoneStatus
  ) => {
    const res = await updateMilestoneStatusAction(milestoneId, status);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to update milestone status.");
      return;
    }
    setMilestones((prev) =>
      prev.map((m) => (m.id === milestoneId ? res.data! : m))
    );
    toast.success("Milestone status updated");
  };

  const handleArchiveMilestone = async (milestoneId: string) => {
    const res = await archiveMilestoneAction(milestoneId);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to archive milestone.");
      return;
    }
    setMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
    setArchivedMilestones((prev) => [res.data!, ...prev]);
    toast.success("Milestone archived");
  };

  const handleRestoreMilestone = async (milestoneId: string) => {
    const res = await restoreMilestoneAction(milestoneId);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to restore milestone.");
      return;
    }
    setArchivedMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
    setMilestones((prev) => [res.data!, ...prev]);
    toast.success("Milestone restored");
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    const res = await deleteMilestoneAction(milestoneId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to delete milestone.");
      return;
    }
    setMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
    setArchivedMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
    setLinkedTasks((prev) => prev.filter((t) => t.milestoneId !== milestoneId));
    setLinkedLearningItems((prev) =>
      prev.filter((l) => l.milestoneId !== milestoneId)
    );
    toast.success("Milestone deleted");
  };

  const renderMilestoneGrid = (
    list: MilestoneRecord[],
    emptyTitle: string,
    emptyDescription: string,
    isArchivedView = false
  ) => {
    if (list.length === 0) {
      return (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Target className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-base font-semibold">{emptyTitle}</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {emptyDescription}
            </p>
            {!isArchivedView && (
              <Button className="mt-4" size="sm" onClick={handleOpenCreate}>
                <Plus className="mr-1.5 h-4 w-4" />
                Create Milestone
              </Button>
            )}
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((m) => {
          const progress =
            progressById.get(m.id) ??
            computeMilestoneProgress(
              m,
              linkedTasks,
              linkedLearningItems,
              seed.todayDate
            );
          const domainName = m.domainId
            ? domainById.get(m.domainId)?.name ?? null
            : null;
          const categoryPath = m.categoryId
            ? getCategoryBreadcrumb(seed.categories, m.categoryId).join(" / ") ||
              null
            : null;

          return (
            <MilestoneCard
              key={m.id}
              milestone={m}
              progress={progress}
              domainName={domainName}
              categoryPath={categoryPath}
              isArchivedView={isArchivedView}
              onOpenDetail={(item) => setDetailMilestoneId(item.id)}
              onEdit={handleOpenEdit}
              onQuickStatusChange={handleQuickStatusChange}
              onArchive={handleArchiveMilestone}
              onRestore={handleRestoreMilestone}
              onDelete={handleDeleteMilestone}
            />
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Personal Milestones
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Break big goals into smaller objectives and derive real progress
            from your linked tasks and learning topics.
          </p>
        </div>

        <Button onClick={handleOpenCreate} className="shrink-0">
          <Plus className="mr-1.5 h-4 w-4" />
          New Milestone
        </Button>
      </div>

      {/* Overview Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Active</span>
              <Flag className="h-3.5 w-3.5 text-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.totalActive}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.inProgressCount} in progress
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Overall Progress</span>
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.overallCompletionPercentage}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Across linked work
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Objectives</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.completedObjectives}/{stats.totalObjectives}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.pendingObjectives} pending
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Overdue</span>
              <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
            </div>
            <p
              className={`mt-1.5 text-2xl font-bold tabular-nums ${
                stats.overdueCount > 0 ? "text-destructive" : ""
              }`}
            >
              {stats.overdueCount}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Past target date
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Upcoming</span>
              <CalendarClock className="h-3.5 w-3.5 text-warning" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.upcomingDeadlinesCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Due within 14d</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Completed</span>
              <Award className="h-3.5 w-3.5 text-success" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.completedCount}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.archivedCount} archived
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Alert Banner */}
      {overdueMilestones.length > 0 && activeTab !== "deadlines" && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            <span>
              <strong className="font-semibold">
                {overdueMilestones.length} overdue milestone
                {overdueMilestones.length > 1 ? "s" : ""}
              </strong>{" "}
              passed their target completion date.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 border-destructive/40 bg-background/80 text-xs"
            onClick={() => setActiveTab("deadlines")}
          >
            Review Deadlines
          </Button>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MilestoneTab)}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2.5 bg-transparent p-0 group-data-horizontal/tabs:h-auto">
          <TabsTrigger
            value="active"
            className="h-10 flex-none gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground sm:text-sm"
          >
            <Target className="h-4 w-4 shrink-0" />
            <span>All Milestones</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground/80">
              {milestones.length}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="deadlines"
            className="h-10 flex-none gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground sm:text-sm"
          >
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>Deadlines & Overdue</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground/80">
              {overdueMilestones.length + upcomingMilestones.length}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="completed"
            className="h-10 flex-none gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground sm:text-sm"
          >
            <Award className="h-4 w-4 shrink-0" />
            <span>Completed</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground/80">
              {recentlyCompletedMilestones.length}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="h-10 flex-none gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground sm:text-sm"
          >
            <Activity className="h-4 w-4 shrink-0" />
            <span>Progress History</span>
          </TabsTrigger>
          <TabsTrigger
            value="archived"
            className="h-10 flex-none gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground sm:text-sm"
          >
            <Archive className="h-4 w-4 shrink-0" />
            <span>Archived</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground/80">
              {archivedMilestones.length}
            </span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Active & Filtered Milestones */}
        <TabsContent value="active" className="mt-4 space-y-4">
          <Card>
            <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative sm:col-span-2 lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search milestones..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Statuses</option>
                {MILESTONE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Priorities</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>

              <select
                aria-label="Filter by domain"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Domains</option>
                <option value="unassigned">Unassigned</option>
                {seed.domains.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort milestones"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as MilestoneSort)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="target_date">Sort: Target Date</option>
                <option value="progress_desc">Sort: Progress %</option>
                <option value="priority">Sort: Priority</option>
                <option value="updated">Sort: Recently Updated</option>
              </select>
            </CardContent>
          </Card>

          {renderMilestoneGrid(
            filteredMilestones,
            milestones.length === 0
              ? "No milestones yet"
              : "No matching milestones",
            milestones.length === 0
              ? "Create your first personal milestone and break it down into actionable tasks and learning topics."
              : "Try adjusting your search or filter criteria."
          )}
        </TabsContent>

        {/* Tab 2: Deadlines & Overdue */}
        <TabsContent value="deadlines" className="mt-4 space-y-6">
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Overdue Milestones ({overdueMilestones.length})
            </h2>
            {renderMilestoneGrid(
              overdueMilestones,
              "No overdue milestones",
              "You are on track with all your milestone target dates."
            )}
          </div>

          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Clock className="h-5 w-5 text-warning" />
              Upcoming Deadlines (Next 14 Days · {upcomingMilestones.length})
            </h2>
            {renderMilestoneGrid(
              upcomingMilestones,
              "No upcoming deadlines in the next 14 days",
              "Milestones due within the next two weeks will appear here."
            )}
          </div>
        </TabsContent>

        {/* Tab 3: Recently Completed */}
        <TabsContent value="completed" className="mt-4 space-y-4">
          {renderMilestoneGrid(
            recentlyCompletedMilestones,
            "No completed milestones yet",
            "Complete your linked objectives and mark milestones as completed to celebrate your wins here."
          )}
        </TabsContent>

        {/* Tab 4: Progress History */}
        <TabsContent value="history" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="h-4 w-4 text-primary" />
                  Overall Completion
                </CardTitle>
                <CardDescription>
                  Derived from all linked tasks and learning topics
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <CompletionRing
                    percentage={stats.overallCompletionPercentage}
                  />
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold">
                      {stats.completedObjectives} of {stats.totalObjectives}{" "}
                      objectives done
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {stats.pendingObjectives} pending across{" "}
                      {stats.totalActive} active milestones
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">Not Started</span>
                    <p className="mt-0.5 text-base font-semibold">
                      {stats.notStartedCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">In Progress</span>
                    <p className="mt-0.5 text-base font-semibold text-primary">
                      {stats.inProgressCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">On Hold</span>
                    <p className="mt-0.5 text-base font-semibold text-warning">
                      {stats.onHoldCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">Completed</span>
                    <p className="mt-0.5 text-base font-semibold text-success">
                      {stats.completedCount}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-primary" />
                  Progress History Timeline
                </CardTitle>
                <CardDescription>
                  Chronological log of milestone creation, linked work, and
                  completed objectives
                </CardDescription>
              </CardHeader>
              <CardContent>
                {allHistoryEvents.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No milestone activity recorded yet.
                  </p>
                ) : (
                  <div className="max-h-[420px] divide-y divide-border/60 overflow-y-auto pr-1">
                    {allHistoryEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setDetailMilestoneId(ev.milestoneId)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-muted/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px]">
                              {ev.title}
                            </Badge>
                            <span className="truncate text-xs font-medium text-muted-foreground">
                              {ev.milestoneTitle}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-sm text-foreground">
                            {ev.summary}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {ev.activityDate}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 5: Archived */}
        <TabsContent value="archived" className="mt-4 space-y-4">
          {archivedMilestones.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Archive className="mb-3 h-10 w-10 text-muted-foreground/60" />
                <h3 className="text-base font-semibold">
                  No archived milestones
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Archived milestones can be restored or permanently deleted
                  here.
                </p>
              </CardContent>
            </Card>
          ) : (
            renderMilestoneGrid(
              archivedMilestones,
              "No archived milestones",
              "",
              true
            )
          )}
        </TabsContent>
      </Tabs>

      {/* Create / Edit Dialog */}
      {(createEditOpen || Boolean(editingMilestone)) && (
        <MilestoneDialog
          key={
            editingMilestone?.id ?? (createEditOpen ? "new-milestone" : "closed")
          }
          open={createEditOpen}
          onOpenChange={setCreateEditOpen}
          domains={seed.domains}
          categories={seed.categories}
          milestone={editingMilestone}
          onSaved={handleSavedMilestone}
        />
      )}

      {/* Detail & Objectives Dialog */}
      {detailMilestone && (
        <MilestoneDetailDialog
          milestone={detailMilestone}
          todayDate={seed.todayDate}
          domainName={
            detailMilestone.domainId
              ? domainById.get(detailMilestone.domainId)?.name ?? null
              : null
          }
          categoryPath={
            detailMilestone.categoryId
              ? getCategoryBreadcrumb(
                  seed.categories,
                  detailMilestone.categoryId
                ).join(" / ") || null
              : null
          }
          linkedTasks={linkedTasks}
          linkedLearningItems={linkedLearningItems}
          availableTasks={availableTasks}
          availableLearningItems={availableLearningItems}
          onOpenChange={(open) => {
            if (!open) setDetailMilestoneId(null);
          }}
          onEdit={(m) => {
            setDetailMilestoneId(null);
            handleOpenEdit(m);
          }}
          onMilestoneUpdated={(updated) => {
            setMilestones((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
            setArchivedMilestones((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }}
          onMilestoneArchived={(archived) => {
            setMilestones((prev) => prev.filter((m) => m.id !== archived.id));
            setArchivedMilestones((prev) => [archived, ...prev]);
          }}
          onMilestoneDeleted={(id) => {
            setMilestones((prev) => prev.filter((m) => m.id !== id));
            setArchivedMilestones((prev) => prev.filter((m) => m.id !== id));
            setLinkedTasks((prev) => prev.filter((t) => t.milestoneId !== id));
            setLinkedLearningItems((prev) =>
              prev.filter((l) => l.milestoneId !== id)
            );
          }}
          onTaskLinked={(linkedTask, newTaskOption) => {
            setLinkedTasks((prev) => [...prev, linkedTask]);
            if (newTaskOption) {
              setAvailableTasks((prev) => [newTaskOption, ...prev]);
            }
          }}
          onTaskUnlinked={(milestoneId, taskId) => {
            setLinkedTasks((prev) =>
              prev.filter(
                (t) => !(t.milestoneId === milestoneId && t.id === taskId)
              )
            );
          }}
          onTaskStatusUpdated={(updatedTask) => {
            setAvailableTasks((prev) =>
              prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
            );
            setLinkedTasks((prev) =>
              prev.map((t) =>
                t.id === updatedTask.id ? { ...t, ...updatedTask } : t
              )
            );
          }}
          onLearningLinked={(linkedItem) => {
            setLinkedLearningItems((prev) => [...prev, linkedItem]);
          }}
          onLearningUnlinked={(milestoneId, learningItemId) => {
            setLinkedLearningItems((prev) =>
              prev.filter(
                (l) =>
                  !(
                    l.milestoneId === milestoneId &&
                    l.learningItemId === learningItemId
                  )
              )
            );
          }}
          onLearningStatusUpdated={(
            learningItemId,
            status: LearningStatus,
            completedAt,
            updatedAt
          ) => {
            setAvailableLearningItems((prev) =>
              prev.map((l) =>
                l.id === learningItemId
                  ? { ...l, status, completedAt, updatedAt }
                  : l
              )
            );
            setLinkedLearningItems((prev) =>
              prev.map((l) =>
                l.learningItemId === learningItemId
                  ? { ...l, status, completedAt, updatedAt }
                  : l
              )
            );
          }}
        />
      )}
    </div>
  );
}
