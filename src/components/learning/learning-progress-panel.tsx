"use client";

import {
  Activity,
  Award,
  BookCheck,
  Flame,
  Link2,
  NotebookPen,
  PlayCircle,
  PlusCircle,
} from "lucide-react";
import { CompletionRing } from "@/components/dashboard/completion-ring";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import dynamic from "next/dynamic";
import type {
  DomainProgressStat,
  LearningActivityEvent,
  LearningDashboardStats,
  LearningStreakStats,
  LearningTrendPoint,
} from "@/types/learning";

const LearningTrendChart = dynamic(
  () =>
    import("./learning-trend-chart").then((mod) => mod.LearningTrendChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-56 w-full animate-pulse rounded-xl bg-muted/40" />
    ),
  }
);

interface LearningProgressPanelProps {
  stats: LearningDashboardStats;
  domainProgress: DomainProgressStat[];
  streak: LearningStreakStats;
  recentActivity: LearningActivityEvent[];
  trendData: LearningTrendPoint[];
  onSelectDomainFilter?: (domainId: string | null) => void;
  onOpenTopic?: (itemId: string) => void;
}

export function LearningProgressPanel({
  stats,
  domainProgress,
  streak,
  recentActivity,
  trendData,
  onSelectDomainFilter,
  onOpenTopic,
}: LearningProgressPanelProps) {
  const pendingOrHold = stats.plannedCount + stats.onHoldCount;

  const getActivityIcon = (type: LearningActivityEvent["type"]) => {
    switch (type) {
      case "journal_entry":
        return <NotebookPen className="h-4 w-4 text-primary" />;
      case "item_completed":
        return <BookCheck className="h-4 w-4 text-success" />;
      case "item_started":
        return <PlayCircle className="h-4 w-4 text-amber-500" />;
      case "reference_added":
        return <Link2 className="h-4 w-4 text-blue-500" />;
      default:
        return <PlusCircle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Overall Progress & Status Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="h-4 w-4 text-primary" />
            Overall Progress
          </CardTitle>
          <CardDescription>
            Completed vs pending topics across your workspace
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <CompletionRing percentage={stats.completionRate} />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">
                {stats.completedCount} of {stats.totalItems} topics completed
              </p>
              <p className="text-xs text-muted-foreground">
                {stats.inProgressCount} in progress · {pendingOrHold} planned / on
                hold
              </p>
            </div>
          </div>

          {/* Stacked progress bar */}
          <div className="space-y-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
              {stats.totalItems > 0 && (
                <>
                  <div
                    className="bg-success transition-all"
                    style={{
                      width: `${(stats.completedCount / stats.totalItems) * 100}%`,
                    }}
                    title={`Completed: ${stats.completedCount}`}
                  />
                  <div
                    className="bg-primary transition-all"
                    style={{
                      width: `${(stats.inProgressCount / stats.totalItems) * 100}%`,
                    }}
                    title={`In Progress: ${stats.inProgressCount}`}
                  />
                  <div
                    className="bg-amber-500/80 transition-all"
                    style={{
                      width: `${(stats.onHoldCount / stats.totalItems) * 100}%`,
                    }}
                    title={`On Hold: ${stats.onHoldCount}`}
                  />
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                Completed ({stats.completedCount})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                In Progress ({stats.inProgressCount})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                On Hold ({stats.onHoldCount})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
                Not Started ({stats.plannedCount})
              </span>
            </div>
          </div>

          {/* Learning Streak */}
          <div className="rounded-xl border bg-muted/25 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame
                  className={`h-5 w-5 ${
                    streak.currentStreak > 0
                      ? "text-amber-500"
                      : "text-muted-foreground"
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold">
                    {streak.currentStreak}-day learning streak
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Based on journal entries &amp; topic completions
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">
                Best: {streak.longestStreak}d
              </Badge>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Active on{" "}
              <span className="font-medium text-foreground">
                {streak.activeDaysLast30}
              </span>{" "}
              of the last 30 days
              {streak.lastActivityDate
                ? ` · Last activity ${streak.lastActivityDate}`
                : ""}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Progress by Domain */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Progress by Domain</CardTitle>
          <CardDescription>
            Completion rate across your learning areas
          </CardDescription>
        </CardHeader>
        <CardContent>
          {domainProgress.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Add domains and topics to see domain-level progress.
            </p>
          ) : (
            <div className="space-y-3">
              {domainProgress.map((dom) => (
                <button
                  key={dom.domainId ?? "unassigned"}
                  type="button"
                  onClick={() => onSelectDomainFilter?.(dom.domainId)}
                  className="block w-full rounded-lg p-1.5 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate font-medium">
                      {dom.domainName}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {dom.completed}/{dom.total} ({dom.completionRate}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${dom.completionRate}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Learning Activity + Activity Sparkline Graph */}
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" />
              Recent Learning Activity
            </CardTitle>
            <CardDescription>
              Latest journal notes, completions, and saved resources
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No learning activity recorded yet. Start by adding a topic or
                journal entry.
              </p>
            ) : (
              <div className="space-y-2">
                {recentActivity.slice(0, 4).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => onOpenTopic?.(act.learningItemId)}
                    className="flex w-full items-start gap-2.5 rounded-lg border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-muted/40"
                  >
                    <div className="mt-0.5 shrink-0">
                      {getActivityIcon(act.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {act.learningItemTitle}
                      </p>
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {act.summary}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{act.activityDate}</span>
                        {act.domainName && (
                          <>
                            <span>·</span>
                            <span className="truncate">{act.domainName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <LearningTrendChart data={trendData} />
      </div>
    </div>
  );
}
