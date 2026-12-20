"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  Flame,
  GraduationCap,
  Inbox,
  Layers,
  NotebookPen,
  RefreshCw,
  Repeat,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  AnalyticsInspectDialog,
  AnalyticsKpiCard,
  AnalyticsSectionHeader,
  ChartCard,
  ChartEmptyState,
  type InspectModalState,
} from "@/components/analytics/analytics-primitives";

const chartLoadingFallback = () => (
  <div className="h-60 w-full animate-pulse rounded-lg bg-muted/60" />
);

const ActivityHeatmapGrid = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.ActivityHeatmapGrid
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const CompletionTrendChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.CompletionTrendChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const DayRatingTrendChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.DayRatingTrendChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const DomainProgressChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.DomainProgressChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const LearningActivityChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.LearningActivityChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const PillarRadarChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.PillarRadarChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const PlannedVsActualChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.PlannedVsActualChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const StatusDonutChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.StatusDonutChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const TimePeriodChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.TimePeriodChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const WeekdayProductivityChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.WeekdayProductivityChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
const WeeklyConsistencyChart = dynamic(
  () =>
    import("@/components/analytics/analytics-charts").then(
      (mod) => mod.WeeklyConsistencyChart
    ),
  { ssr: false, loading: chartLoadingFallback }
);
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ANALYTICS_PRESET_OPTIONS } from "@/lib/utils/analytics-date";
import type {
  AnalyticsDashboardPayload,
  AnalyticsDatePreset,
} from "@/types/analytics";

type SectionFilter =
  | "all"
  | "productivity"
  | "consistency"
  | "learning"
  | "growth";

function formatDayCount(count: number): string {
  return `${count} ${count <= 1 ? "Day" : "Days"}`;
}

export function AnalyticsDashboard({
  initialData,
}: {
  initialData: AnalyticsDashboardPayload;
}) {
  const [data, setData] = useState<AnalyticsDashboardPayload>(initialData);
  const [activePreset, setActivePreset] = useState<AnalyticsDatePreset>(
    initialData.dateRange.preset
  );
  const [customFrom, setCustomFrom] = useState(initialData.dateRange.from);
  const [customTo, setCustomTo] = useState(initialData.dateRange.to);
  const [showCustomPicker, setShowCustomPicker] = useState(
    initialData.dateRange.preset === "custom"
  );
  const [section, setSection] = useState<SectionFilter>("all");
  const [trendMode, setTrendMode] = useState<"daily" | "weekly">(
    initialData.dateRange.totalDays > 45 ? "weekly" : "daily"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectModal, setInspectModal] = useState<InspectModalState | null>(
    null
  );

  async function loadRange(
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string
  ) {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom" && from && to) {
        params.set("from", from);
        params.set("to", to);
      }

      const res = await fetch(`/api/analytics?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error ?? "Failed to load analytics");
      }

      const nextPayload = body as AnalyticsDashboardPayload;
      setData(nextPayload);
      setActivePreset(nextPayload.dateRange.preset);
      setCustomFrom(nextPayload.dateRange.from);
      setCustomTo(nextPayload.dateRange.to);
      setTrendMode(nextPayload.dateRange.totalDays > 45 ? "weekly" : "daily");

      if (typeof window !== "undefined") {
        const nextUrl = `${window.location.pathname}?${params.toString()}`;
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to refresh analytics."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handlePresetClick(preset: AnalyticsDatePreset) {
    if (preset === "custom") {
      setShowCustomPicker(true);
      setActivePreset("custom");
      return;
    }
    setShowCustomPicker(false);
    void loadRange(preset);
  }

  function handleCustomApply() {
    if (!customFrom || !customTo) {
      setErrorMsg("Please select both a start date and an end date.");
      return;
    }
    if (customFrom > customTo) {
      setErrorMsg("Start date must be on or before end date.");
      return;
    }
    void loadRange("custom", customFrom, customTo);
  }

  const { productivity, consistency, learning, personalGrowth, dateRange } =
    data;

  const hasTaskData =
    productivity.totalTasks > 0 ||
    productivity.plannedVsActual.uniquePlannedTasks > 0;
  const hasConsistencyData =
    consistency.activeDaysInRange > 0 ||
    consistency.endNotes.reviewedCount > 0 ||
    consistency.endNotes.draftOrInProgressCount > 0;
  const hasLearningData =
    learning.totalItems > 0 ||
    learning.journalEntriesInRange > 0 ||
    learning.referencesInRange > 0;
  const hasGrowthData =
    personalGrowth.milestones.total > 0 ||
    personalGrowth.goals.total > 0 ||
    personalGrowth.pillars.length > 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Analytics
              </h1>
              <Badge variant="secondary" className="text-xs font-medium">
                {dateRange.label}
              </Badge>
              <Badge variant="outline" className="text-[11px]">
                {data.timezone}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Real-time metrics across END Notes, Tasks, Learning, Inbox,
              Milestones, and Annual Goals ({dateRange.from} to {dateRange.to}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ANALYTICS_PRESET_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={activePreset === opt.value ? "default" : "outline"}
                onClick={() => handlePresetClick(opt.value)}
                disabled={isLoading}
                className="h-8 px-2.5 text-xs"
              >
                {opt.label}
              </Button>
            ))}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={isLoading}
              onClick={() =>
                void loadRange(
                  activePreset,
                  activePreset === "custom" ? customFrom : undefined,
                  activePreset === "custom" ? customTo : undefined
                )
              }
              title="Refresh analytics"
              className="h-8 w-8"
            >
              <RefreshCw
                className={cn("h-4 w-4", isLoading && "animate-spin")}
              />
            </Button>
          </div>
        </div>

        {showCustomPicker ? (
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border/60 pt-4">
            <div className="space-y-1">
              <label
                htmlFor="analytics-from"
                className="text-xs font-medium text-muted-foreground"
              >
                From
              </label>
              <Input
                id="analytics-from"
                type="date"
                value={customFrom}
                max={data.todayDate}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="h-8 w-40 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="analytics-to"
                className="text-xs font-medium text-muted-foreground"
              >
                To
              </label>
              <Input
                id="analytics-to"
                type="date"
                value={customTo}
                max={data.todayDate}
                onChange={(e) => setCustomTo(e.target.value)}
                className="h-8 w-40 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleCustomApply}
              disabled={isLoading}
              className="h-8 text-xs"
            >
              Apply Range
            </Button>
          </div>
        ) : null}

        {/* Section Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div
            role="tablist"
            aria-label="Analytics sections"
            className="flex flex-wrap items-center gap-2"
          >
            {(
              [
                { value: "all", label: "All Sections", icon: Layers },
                {
                  value: "productivity",
                  label: "Productivity",
                  icon: TrendingUp,
                },
                {
                  value: "consistency",
                  label: "Consistency",
                  icon: Calendar,
                },
                { value: "learning", label: "Learning", icon: BookOpen },
                {
                  value: "growth",
                  label: "Personal Growth",
                  icon: Compass,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = section === tab.value;
              return (
                <Button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  size="sm"
                  variant={isActive ? "default" : "outline"}
                  onClick={() => setSection(tab.value)}
                  className={cn(
                    "h-8 gap-1.5 px-3 text-xs font-medium",
                    isActive
                      ? "shadow-xs"
                      : "bg-muted/30 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </Button>
              );
            })}
          </div>

          {!data.persistenceReady ? (
            <Badge variant="destructive" className="text-xs">
              Supabase not configured — showing empty live state
            </Badge>
          ) : null}
        </div>
      </div>

      {/* Error State */}
      {errorMsg ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              void loadRange(
                activePreset,
                activePreset === "custom" ? customFrom : undefined,
                activePreset === "custom" ? customTo : undefined
              )
            }
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* Main Content (dimmed gently while refreshing) */}
      <div
        className={cn(
          "space-y-8 transition-opacity duration-200",
          isLoading && "pointer-events-none opacity-60"
        )}
      >
        {/* Top Executive Summary Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <AnalyticsKpiCard
            title="Tasks Completed"
            value={productivity.completedTasks}
            subtitle={`${productivity.completionRate}% completion rate (${productivity.pendingTasks + productivity.inProgressTasks} open)`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            delta={productivity.completionComparison}
            accentClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            onInspect={() =>
              setInspectModal({
                title: "Tasks in Selected Period",
                description: `Showing up to 50 canonical tasks scheduled or completed between ${dateRange.from} and ${dateRange.to} (carried-forward tasks are deduplicated).`,
                sourceHref: "/end-note",
                sourceLabel: "END Note",
                rows: productivity.inspectTasks.map((t) => ({
                  id: t.id,
                  primary: t.title,
                  secondary: `${t.category ?? "General"} · Scheduled ${t.scheduledDate}${t.postponementCount > 0 ? ` · Postponed ${t.postponementCount}×` : ""}`,
                  badge: t.status,
                  meta: t.priority,
                })),
              })
            }
          />
          <AnalyticsKpiCard
            title="Active-Day Streak"
            value={formatDayCount(consistency.currentStreak)}
            subtitle={`Best: ${formatDayCount(consistency.longestStreakAllTime)} · ${consistency.activeDaysInRange}/${consistency.totalDaysInRange} active days`}
            icon={<Flame className="h-4 w-4" />}
            delta={consistency.consistencyComparison}
            deltaSuffix="active days vs prev"
            accentClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          />
          <AnalyticsKpiCard
            title="Learning Activity"
            value={learning.completedInRange}
            subtitle={`${learning.startedInRange} started · ${learning.journalEntriesInRange} journal notes`}
            icon={<GraduationCap className="h-4 w-4" />}
            delta={learning.completedComparison}
            deltaSuffix="completed vs prev"
            accentClassName="bg-sky-500/10 text-sky-600 dark:text-sky-400"
            onInspect={() =>
              setInspectModal({
                title: "Learning Items",
                description:
                  "Recent learning topics across your domains and categories.",
                sourceHref: "/learning",
                sourceLabel: "Learning",
                rows: learning.inspectItems.map((i) => ({
                  id: i.id,
                  primary: i.title,
                  secondary: `${i.domainName}${i.startDate ? ` · Started ${i.startDate}` : ""}`,
                  badge: i.status,
                  meta: i.priority,
                })),
              })
            }
          />
          <AnalyticsKpiCard
            title="Milestone Progress"
            value={`${personalGrowth.milestones.averageProgress}%`}
            subtitle={`${personalGrowth.milestones.completedCount} completed · ${personalGrowth.milestones.activeCount} active`}
            icon={<Flag className="h-4 w-4" />}
            accentClassName="bg-primary/10 text-primary"
            onInspect={() =>
              setInspectModal({
                title: "Personal Milestones",
                description:
                  "Progress computed from linked tasks and learning items.",
                sourceHref: "/milestones",
                sourceLabel: "Milestones",
                rows: personalGrowth.milestones.items.map((m) => ({
                  id: m.id,
                  primary: m.title,
                  secondary: `${m.completedObjectives}/${m.totalObjectives} objectives (${m.completionPercentage}%)${m.targetDate ? ` · Target ${m.targetDate}` : ""}`,
                  badge: m.status,
                  meta: m.isOverdue ? "Overdue" : m.priority,
                })),
              })
            }
          />
        </div>

        {/* ==================== SECTION A: PRODUCTIVITY ==================== */}
        {section === "all" || section === "productivity" ? (
          <section className="space-y-4">
            <AnalyticsSectionHeader
              icon={<TrendingUp className="h-5 w-5" />}
              title="Productivity Analytics"
              description="Task completion, planned vs actual execution, time-of-day peaks, and postponement patterns."
              badge={`${productivity.totalTasks} canonical tasks`}
            />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Completion Trend */}
              <ChartCard
                className="lg:col-span-2"
                title="Completion Trend"
                subtitle="Canonical tasks completed vs open across the selected period (carried-forward tasks are not double-counted)"
                action={
                  <div className="flex items-center rounded-lg border border-border p-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={trendMode === "daily" ? "secondary" : "ghost"}
                      onClick={() => setTrendMode("daily")}
                      className="h-6 px-2 text-xs"
                    >
                      Daily
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={trendMode === "weekly" ? "secondary" : "ghost"}
                      onClick={() => setTrendMode("weekly")}
                      className="h-6 px-2 text-xs"
                    >
                      Weekly
                    </Button>
                  </div>
                }
              >
                {hasTaskData ? (
                  <CompletionTrendChart
                    data={
                      trendMode === "daily"
                        ? productivity.dailyTrend
                        : productivity.weeklyTrend
                    }
                    mode={trendMode}
                  />
                ) : (
                  <ChartEmptyState
                    actionHref="/end-note"
                    actionLabel="Plan in END Note"
                  />
                )}
              </ChartCard>

              {/* Status Breakdown */}
              <ChartCard
                title="Task Status Breakdown"
                subtitle="Distribution across active, completed, postponed, and blocked states"
              >
                {productivity.statusBreakdown.length > 0 ? (
                  <StatusDonutChart data={productivity.statusBreakdown} />
                ) : (
                  <ChartEmptyState
                    title="No tasks in this period"
                    description="Create or schedule tasks to see your status breakdown."
                  />
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Planned vs Actually Completed */}
              <ChartCard
                title="Planned vs Actually Completed"
                subtitle={`Unique planned tasks: ${productivity.plannedVsActual.uniquePlannedCompleted}/${productivity.plannedVsActual.uniquePlannedTasks} (${productivity.plannedVsActual.plannedCompletionRate}%) · Unplanned done: ${productivity.plannedVsActual.totalUnplannedCompleted}`}
              >
                {productivity.plannedVsActual.uniquePlannedTasks > 0 ||
                productivity.plannedVsActual.totalUnplannedCompleted > 0 ? (
                  <PlannedVsActualChart
                    data={productivity.plannedVsActual.dailySeries}
                  />
                ) : (
                  <ChartEmptyState
                    title="No daily activities logged"
                    description="Add planned or unplanned activities in END Note to compare plan vs execution."
                    actionHref="/end-note"
                    actionLabel="Open END Note"
                  />
                )}
              </ChartCard>

              {/* Productivity by Day & Time Period */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ChartCard
                  title="By Day of Week"
                  subtitle="Completions across Mon–Sun"
                >
                  {productivity.completedTasks > 0 ? (
                    <WeekdayProductivityChart data={productivity.byWeekday} />
                  ) : (
                    <ChartEmptyState title="No completions yet" />
                  )}
                </ChartCard>

                <ChartCard
                  title="By Time Period"
                  subtitle={
                    productivity.timedCompletionsCount > 0
                      ? `Based on ${productivity.timedCompletionsCount} timestamped completions`
                      : "Uses completion timestamps in your timezone"
                  }
                >
                  {productivity.timedCompletionsCount > 0 ? (
                    <TimePeriodChart data={productivity.byTimePeriod} />
                  ) : (
                    <ChartEmptyState
                      title="No timed completions"
                      description="Complete tasks to reveal your peak morning, afternoon, or evening hours."
                    />
                  )}
                </ChartCard>
              </div>
            </div>

            {/* Postponement + Priority/Category + Inbox Flow */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Postponement Frequency */}
              <ChartCard
                title="Postponement & Carry-Forward"
                subtitle={`${productivity.postponement.eventsInRange} reschedule events in range (${productivity.postponement.carryForwardEventsInRange} carry-forwards)`}
                action={
                  <Badge variant="outline" className="text-xs">
                    <Repeat className="mr-1 h-3 w-3" />
                    Avg {productivity.postponement.avgPostponementsPerPostponedTask}×
                  </Badge>
                }
              >
                {productivity.postponement.topPostponedTasks.length > 0 ? (
                  <div className="space-y-2">
                    {productivity.postponement.topPostponedTasks
                      .slice(0, 5)
                      .map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-foreground">
                              {task.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {task.originalScheduledDate} →{" "}
                              {task.currentScheduledDate}
                            </p>
                          </div>
                          <Badge
                            variant="secondary"
                            className="shrink-0 text-[11px]"
                          >
                            {Math.max(
                              task.postponementCount,
                              task.eventsInRange
                            )}
                            ×
                          </Badge>
                        </div>
                      ))}
                  </div>
                ) : (
                  <ChartEmptyState
                    title="Zero postponements"
                    description="No tasks were postponed or carried forward in this period."
                  />
                )}
              </ChartCard>

              {/* Priority & Category Performance */}
              <ChartCard
                title="Priority & Category Breakdown"
                subtitle="Completion rates by priority and top task categories"
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    {productivity.priorityBreakdown.map((p) => (
                      <div key={p.priority} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">
                            {p.label} Priority
                          </span>
                          <span className="text-muted-foreground">
                            {p.completed}/{p.total} ({p.completionRate}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              p.priority === "high"
                                ? "bg-rose-500"
                                : p.priority === "medium"
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            )}
                            style={{ width: `${p.completionRate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {productivity.categoryBreakdown.length > 0 ? (
                    <div className="border-t border-border/60 pt-3">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">
                        Top Categories
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {productivity.categoryBreakdown
                          .slice(0, 6)
                          .map((cat) => (
                            <Badge
                              key={cat.category}
                              variant="outline"
                              className="text-[11px]"
                            >
                              {cat.category}: {cat.completed}/{cat.total}
                            </Badge>
                          ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </ChartCard>

              {/* Inbox Capture-to-Action */}
              <ChartCard
                title="Inbox Capture-to-Action"
                subtitle="How captured ideas & notes convert into structured work"
                action={
                  <Inbox className="h-4 w-4 text-muted-foreground" />
                }
              >
                {productivity.inboxFlow.capturedInRange > 0 ||
                productivity.inboxFlow.processedInRange > 0 ||
                productivity.inboxFlow.openUnprocessedTotal > 0 ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-muted/40 p-2.5">
                        <p className="text-lg font-bold text-foreground">
                          {productivity.inboxFlow.capturedInRange}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Captured
                        </p>
                      </div>
                      <div className="rounded-lg bg-emerald-500/10 p-2.5">
                        <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                          {productivity.inboxFlow.processedInRange}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Processed
                        </p>
                      </div>
                      <div className="rounded-lg bg-amber-500/10 p-2.5">
                        <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                          {productivity.inboxFlow.openUnprocessedTotal}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Open Queue
                        </p>
                      </div>
                    </div>

                    {productivity.inboxFlow.byConvertedType.length > 0 ? (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">
                          Converted Into
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {productivity.inboxFlow.byConvertedType.map((c) => (
                            <Badge
                              key={c.type}
                              variant="secondary"
                              className="text-xs"
                            >
                              {c.label}: {c.count}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <ChartEmptyState
                    title="No Inbox activity"
                    description="Quick-capture ideas in Inbox to track capture-to-action velocity."
                    actionHref="/inbox"
                    actionLabel="Open Inbox"
                  />
                )}
              </ChartCard>
            </div>
          </section>
        ) : null}

        {/* ==================== SECTION B: CONSISTENCY ==================== */}
        {section === "all" || section === "consistency" ? (
          <section className="space-y-4">
            <AnalyticsSectionHeader
              icon={<Calendar className="h-5 w-5" />}
              title="Consistency & Reflection Analytics"
              description="Daily activity cadence, streaks, weekly consistency, and END Note completion & ratings."
              badge={`${consistency.consistencyRate}% consistency`}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <AnalyticsKpiCard
                title="Active Days"
                value={`${consistency.activeDaysInRange} / ${consistency.totalDaysInRange}`}
                subtitle={`${consistency.consistencyRate}% of days in range`}
                icon={<Sparkles className="h-4 w-4" />}
              />
              <AnalyticsKpiCard
                title="Current / Longest Streak"
                value={`${formatDayCount(consistency.currentStreak)} / ${formatDayCount(consistency.longestStreakAllTime)}`}
                subtitle={`Best in selected range: ${formatDayCount(consistency.longestStreakInRange)}`}
                icon={<Flame className="h-4 w-4" />}
                accentClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
              />
              <AnalyticsKpiCard
                title="Completed END Notes"
                value={consistency.endNotes.reviewedCount}
                subtitle={`${consistency.endNotes.completionRate}% reviewed · ${consistency.endNotes.draftOrInProgressCount} in draft`}
                icon={<NotebookPen className="h-4 w-4" />}
                accentClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                onInspect={() =>
                  setInspectModal({
                    title: "END Notes in Selected Period",
                    description: `Daily reflection entries between ${dateRange.from} and ${dateRange.to}.`,
                    sourceHref: "/end-note",
                    sourceLabel: "END Note",
                    rows: consistency.inspectNotes.map((n) => ({
                      id: n.id,
                      primary: n.localDate,
                      secondary: `Mood: ${n.mood ?? "—"} · Rating: ${n.dayRating ? `${n.dayRating}/5` : "—"}`,
                      badge: n.lifecycleStatus,
                    })),
                  })
                }
              />
              <AnalyticsKpiCard
                title="Average Day Rating"
                value={
                  consistency.endNotes.avgDayRating !== null
                    ? `${consistency.endNotes.avgDayRating} / 5`
                    : "—"
                }
                subtitle={
                  consistency.endNotes.ratedDaysCount > 0
                    ? `Across ${consistency.endNotes.ratedDaysCount} rated days`
                    : "No day ratings logged yet"
                }
                icon={<Clock className="h-4 w-4" />}
                accentClassName="bg-sky-500/10 text-sky-600 dark:text-sky-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title="Daily Activity Heatmap"
                subtitle="Hover any day to inspect completions, journal entries, and END Note status"
              >
                {consistency.dailyHeatmap.length > 0 ? (
                  <ActivityHeatmapGrid data={consistency.dailyHeatmap} />
                ) : (
                  <ChartEmptyState />
                )}
              </ChartCard>

              <ChartCard
                title="Weekly Consistency"
                subtitle="Active days per week alongside reviewed END Notes"
              >
                {hasConsistencyData ? (
                  <WeeklyConsistencyChart
                    data={consistency.weeklyConsistency}
                  />
                ) : (
                  <ChartEmptyState
                    actionHref="/end-note"
                    actionLabel="Write END Note"
                  />
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title="Day Rating Trend"
                subtitle="Self-rated day quality (1–5) from END Notes"
              >
                {consistency.endNotes.ratingTrend.length > 0 ? (
                  <DayRatingTrendChart
                    data={consistency.endNotes.ratingTrend}
                  />
                ) : (
                  <ChartEmptyState
                    title="No day ratings in range"
                    description="Rate your day (1–5) in End of Day reflection to track mood & energy trends."
                    actionHref="/end-note"
                    actionLabel="Open END Note"
                  />
                )}
              </ChartCard>

              <ChartCard
                title="Mood & Reflection Distribution"
                subtitle="Recorded moods across END Notes in this period"
              >
                {consistency.endNotes.moodDistribution.length > 0 ? (
                  <div className="space-y-2.5 pt-1">
                    {consistency.endNotes.moodDistribution.map((m) => {
                      const totalMoods =
                        consistency.endNotes.moodDistribution.reduce(
                          (s, x) => s + x.count,
                          0
                        );
                      const pct =
                        totalMoods > 0
                          ? Math.round((m.count / totalMoods) * 100)
                          : 0;
                      return (
                        <div key={m.mood} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">
                              {m.label}
                            </span>
                            <span className="text-muted-foreground">
                              {m.count} days ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <ChartEmptyState
                    title="No moods recorded"
                    description="Select a mood in your END Note to see emotional patterns."
                  />
                )}
              </ChartCard>
            </div>
          </section>
        ) : null}

        {/* ==================== SECTION C: LEARNING ==================== */}
        {section === "all" || section === "learning" ? (
          <section className="space-y-4">
            <AnalyticsSectionHeader
              icon={<BookOpen className="h-5 w-5" />}
              title="Learning Analytics"
              description="Topics started and completed, domain mastery, learning activity over time, and active categories."
              badge={`${learning.totalItems} total topics`}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <AnalyticsKpiCard
                title="Started in Period"
                value={learning.startedInRange}
                subtitle={`${learning.inProgressCount} currently in progress`}
                icon={<BookOpen className="h-4 w-4" />}
                delta={learning.startedComparison}
              />
              <AnalyticsKpiCard
                title="Completed in Period"
                value={learning.completedInRange}
                subtitle={`${learning.overallCompletionRate}% overall library completion`}
                icon={<CheckCircle2 className="h-4 w-4" />}
                delta={learning.completedComparison}
                accentClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              />
              <AnalyticsKpiCard
                title="Journal Entries"
                value={learning.journalEntriesInRange}
                subtitle={`Across ${learning.activeLearningDaysInRange} active learning days`}
                icon={<NotebookPen className="h-4 w-4" />}
                accentClassName="bg-sky-500/10 text-sky-600 dark:text-sky-400"
              />
              <AnalyticsKpiCard
                title="References Saved"
                value={learning.referencesInRange}
                subtitle={
                  learning.referenceTypes[0]
                    ? `Top: ${learning.referenceTypes[0].label} (${learning.referenceTypes[0].count})`
                    : "Articles, docs, videos & books"
                }
                icon={<Layers className="h-4 w-4" />}
                accentClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title="Learning Activity Over Time"
                subtitle="Items started, completed, journal notes, and saved references"
              >
                {hasLearningData ? (
                  <LearningActivityChart data={learning.activityOverTime} />
                ) : (
                  <ChartEmptyState
                    actionHref="/learning"
                    actionLabel="Explore Learning"
                  />
                )}
              </ChartCard>

              <ChartCard
                title="Progress by Domain"
                subtitle="Completed, in-progress, and pending topics per domain"
              >
                {learning.domainProgress.length > 0 ? (
                  <DomainProgressChart data={learning.domainProgress} />
                ) : (
                  <ChartEmptyState
                    title="No learning domains populated"
                    description="Assign learning items to domains to visualize progress across areas."
                    actionHref="/learning"
                    actionLabel="Open Learning"
                  />
                )}
              </ChartCard>
            </div>

            <ChartCard
              title="Most Active Learning Categories"
              subtitle="Ranked by active items, journal entries, and saved references in the selected period"
            >
              {learning.topCategories.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {learning.topCategories.map((cat) => (
                    <div
                      key={cat.categoryId}
                      className="rounded-xl border border-border/70 bg-muted/20 p-3"
                    >
                      <p className="truncate text-sm font-semibold text-foreground">
                        {cat.categoryName}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {cat.domainName}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <Badge variant="secondary">
                          {cat.completedCount}/{cat.itemsCount} done
                        </Badge>
                        {cat.journalEntriesInRange > 0 ? (
                          <Badge variant="outline">
                            {cat.journalEntriesInRange} notes
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <ChartEmptyState
                  title="No category activity yet"
                  description="Tag learning items with categories and log journal notes to surface your top focus areas."
                />
              )}
            </ChartCard>
          </section>
        ) : null}

        {/* ==================== SECTION D: PERSONAL GROWTH ==================== */}
        {section === "all" || section === "growth" ? (
          <section className="space-y-4">
            <AnalyticsSectionHeader
              icon={<Compass className="h-5 w-5" />}
              title="Personal Growth Analytics"
              description="Milestone completion, linked objective progress, annual goals, and life pillar balance."
              badge={`${personalGrowth.goals.year} Blueprint`}
            />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Milestone Status */}
              <ChartCard
                title="Active vs Completed Milestones"
                subtitle={`${personalGrowth.milestones.activeCount} active · ${personalGrowth.milestones.completedCount} completed (${personalGrowth.milestones.completedInRange} in range)`}
              >
                {personalGrowth.milestones.statusBreakdown.length > 0 ? (
                  <StatusDonutChart
                    data={personalGrowth.milestones.statusBreakdown}
                  />
                ) : (
                  <ChartEmptyState
                    title="No milestones created"
                    description="Create milestones to track multi-step personal goals."
                    actionHref="/milestones"
                    actionLabel="Create Milestone"
                  />
                )}
              </ChartCard>

              {/* Milestone Progress List */}
              <ChartCard
                className="lg:col-span-2"
                title="Milestone Completion Progress"
                subtitle="Calculated from linked tasks and learning items"
                action={
                  <Link
                    href="/milestones"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-7 text-xs"
                    )}
                  >
                    View All
                  </Link>
                }
              >
                {personalGrowth.milestones.items.length > 0 ? (
                  <div className="space-y-3">
                    {personalGrowth.milestones.items.slice(0, 6).map((m) => (
                      <div key={m.id} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-xs font-medium text-foreground sm:text-sm">
                              {m.title}
                            </span>
                            {m.isOverdue ? (
                              <Badge
                                variant="destructive"
                                className="text-[10px]"
                              >
                                Overdue
                              </Badge>
                            ) : null}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {m.completedObjectives}/{m.totalObjectives}{" "}
                            objectives · {m.completionPercentage}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              m.status === "completed"
                                ? "bg-emerald-500"
                                : m.isOverdue
                                  ? "bg-rose-500"
                                  : "bg-primary"
                            )}
                            style={{ width: `${m.completionPercentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <ChartEmptyState
                    title="No milestones yet"
                    description="Link tasks and learning items to milestones to track long-term progress."
                    actionHref="/milestones"
                    actionLabel="Open Milestones"
                  />
                )}
              </ChartCard>
            </div>

            {/* Annual Goals & Life Pillars */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title={`Personal Goals (${personalGrowth.goals.year})`}
                subtitle={`${personalGrowth.goals.achievedCount} achieved · ${personalGrowth.goals.onTrackCount} on track · Avg progress ${personalGrowth.goals.averageProgress}%`}
                action={
                  <Target className="h-4 w-4 text-muted-foreground" />
                }
              >
                {hasGrowthData && personalGrowth.goals.items.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      {personalGrowth.goals.byTier.map((tier) => (
                        <div
                          key={tier.tier}
                          className="rounded-lg border border-border/60 bg-muted/20 p-2.5 text-center"
                        >
                          <p className="text-xs font-medium text-muted-foreground">
                            {tier.label}
                          </p>
                          <p className="mt-0.5 text-base font-bold text-foreground">
                            {tier.averageProgress}%
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {tier.count} goals
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 pt-1">
                      {personalGrowth.goals.items.slice(0, 5).map((g) => (
                        <div key={g.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-foreground">
                              {g.title}
                            </span>
                            <span className="shrink-0 text-muted-foreground">
                              {g.currentValue}/{g.targetValue} {g.unit} (
                              {g.progressPercent}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${g.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <ChartEmptyState
                    title="No annual goals set"
                    description="Define your yearly targets in Aim of the Year to track goal momentum."
                    actionHref="/aim-of-year"
                    actionLabel="Open Aim of the Year"
                  />
                )}
              </ChartCard>

              <ChartCard
                title="Life Pillar Balance"
                subtitle="Current vs target scores across your 6 life pillars"
              >
                {personalGrowth.pillars.length > 0 ? (
                  <PillarRadarChart data={personalGrowth.pillars} />
                ) : (
                  <ChartEmptyState
                    title="No life pillar scores yet"
                    description="Score your 6 life pillars in Aim of the Year to visualize balance."
                    actionHref="/aim-of-year"
                    actionLabel="Set Pillar Scores"
                  />
                )}
              </ChartCard>
            </div>
          </section>
        ) : null}
      </div>

      {/* Record Inspection Dialog */}
      <AnalyticsInspectDialog
        state={inspectModal}
        onClose={() => setInspectModal(null)}
      />
    </div>
  );
}
