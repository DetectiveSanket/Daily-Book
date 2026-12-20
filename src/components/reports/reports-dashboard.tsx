"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileText,
  Flag,
  Flame,
  GraduationCap,
  Inbox,
  NotebookPen,
  Printer,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDayRatingOption } from "@/lib/constants/day-rating";
import { cn } from "@/lib/utils";
import type {
  ReportsPayload,
  ReportTaskItem,
  ReportType,
} from "@/types/reports";

const reportChartLoading = () => (
  <div className="h-56 w-full animate-pulse rounded-lg bg-muted/50" />
);

const ReportDailyActivityChart = dynamic(
  () =>
    import("@/components/reports/reports-charts").then(
      (mod) => mod.ReportDailyActivityChart
    ),
  { ssr: false, loading: reportChartLoading }
);

const ReportDomainLearningChart = dynamic(
  () =>
    import("@/components/reports/reports-charts").then(
      (mod) => mod.ReportDomainLearningChart
    ),
  { ssr: false, loading: reportChartLoading }
);

const ReportWeeklyTrendChart = dynamic(
  () =>
    import("@/components/reports/reports-charts").then(
      (mod) => mod.ReportWeeklyTrendChart
    ),
  { ssr: false, loading: reportChartLoading }
);

const PRIORITY_BADGE_CLASSES: Record<string, string> = {
  high: "bg-destructive/12 text-destructive border-destructive/20",
  medium: "bg-warning/15 text-warning border-warning/25",
  low: "bg-muted text-muted-foreground border-border",
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  completed: "bg-success/15 text-success border-success/25",
  in_progress: "bg-chart-4/15 text-chart-4 border-chart-4/25",
  pending: "bg-muted text-muted-foreground border-border",
  postponed: "bg-warning/15 text-warning border-warning/25",
  blocked: "bg-destructive/12 text-destructive border-destructive/20",
  not_started: "bg-muted text-muted-foreground border-border",
};

function PriorityBadge({ priority }: { priority: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] uppercase tracking-wider font-semibold",
        PRIORITY_BADGE_CLASSES[priority] ?? PRIORITY_BADGE_CLASSES.medium
      )}
    >
      {priority}
    </Badge>
  );
}

function TaskRow({ item }: { item: ReportTaskItem }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-border/70 bg-card/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.isFocus && (
            <Badge
              variant="secondary"
              className="text-[10px] bg-primary/12 text-primary border-primary/20"
            >
              Focus
            </Badge>
          )}
          <span className="text-sm font-medium text-foreground break-words">
            {item.title}
          </span>
        </div>
        {item.notes && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {item.notes}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <Badge variant="outline" className="text-[10px] capitalize">
          {item.activityKind}
        </Badge>
        <PriorityBadge priority={item.priority} />
        <Badge
          variant="outline"
          className={cn(
            "text-[10px] capitalize",
            STATUS_BADGE_CLASSES[item.status] ?? ""
          )}
        >
          {item.status.replace("_", " ")}
        </Badge>
        {item.postponementCount > 0 && (
          <Badge
            variant="outline"
            className="text-[10px] bg-warning/10 text-warning border-warning/25"
          >
            {item.postponementCount}x postponed
          </Badge>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "success" | "warning" | "primary";
}) {
  const iconColor =
    tone === "success"
      ? "text-success bg-success/12"
      : tone === "warning"
        ? "text-warning bg-warning/12"
        : tone === "primary"
          ? "text-primary bg-primary/12"
          : "text-muted-foreground bg-muted";

  return (
    <Card data-print-card="true" className="border-border/80">
      <CardContent className="p-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground truncate">
            {subtext}
          </p>
        </div>
        <div className={cn("rounded-xl p-2 shrink-0", iconColor)}>
          <Icon className="h-4 w-4" />
        </div>
      </CardContent>
    </Card>
  );
}

export function ReportsDashboard({
  initialData,
}: {
  initialData: ReportsPayload;
}) {
  const [data, setData] = useState<ReportsPayload>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadReport(type: ReportType, date?: string) {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ type });
      if (date) params.set("date", date);

      const res = await fetch(`/api/reports?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errBody?.error ?? "Failed to load report");
      }
      const nextPayload = (await res.json()) as ReportsPayload;
      setData(nextPayload);

      const url = new URL(window.location.href);
      url.searchParams.set("type", nextPayload.period.type);
      url.searchParams.set("date", nextPayload.period.anchorDate);
      window.history.replaceState({}, "", url.toString());
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load report";
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  function handleTabChange(nextType: string) {
    if (nextType === "daily" || nextType === "weekly" || nextType === "monthly") {
      void loadReport(nextType, data.todayDate);
    }
  }

  function handleDateInputChange(value: string) {
    if (!value) return;
    const normalized =
      data.period.type === "monthly" && /^\d{4}-\d{2}$/.test(value)
        ? `${value}-01`
        : value;
    void loadReport(data.period.type, normalized);
  }

  async function handleDownloadPdf() {
    setIsExporting(true);
    try {
      const { generateReportPdfBytes } = await import(
        "@/lib/utils/reports-pdf"
      );
      const pdfBytes = generateReportPdfBytes(data);
      const buffer = new ArrayBuffer(pdfBytes.byteLength);
      new Uint8Array(buffer).set(pdfBytes);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${data.period.fileSlug}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${data.period.fileSlug}.pdf`);
    } catch (error) {
      console.error("[ReportsDashboard] PDF export failed:", error);
      toast.error("Could not generate PDF. Try using Print instead.");
    } finally {
      setIsExporting(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const ratingOption = getDayRatingOption(data.dailyNote?.dayRating);
  const reportTitle =
    data.period.type === "daily"
      ? "Daily Report"
      : data.period.type === "weekly"
        ? "Weekly Report"
        : "Monthly Report";

  const currentJumpLabel =
    data.period.type === "daily"
      ? "Today"
      : data.period.type === "weekly"
        ? "This Week"
        : "This Month";

  return (
    <div className="space-y-6">
      {/* Interactive Toolbar (hidden when printing) */}
      <div
        data-print-hide="true"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Reports
              </h1>
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Structured daily, weekly, and monthly reviews across your entire
              Personal Growth OS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              disabled={isLoading}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadPdf}
              disabled={isLoading || isExporting}
            >
              <Download className="mr-1.5 h-4 w-4" />
              {isExporting ? "Generating..." : "Download PDF"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border/70 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={data.period.type}
            onValueChange={handleTabChange}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 lg:w-auto">
              <TabsTrigger value="daily" disabled={isLoading}>
                Daily
              </TabsTrigger>
              <TabsTrigger value="weekly" disabled={isLoading}>
                Weekly
              </TabsTrigger>
              <TabsTrigger value="monthly" disabled={isLoading}>
                Monthly
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void loadReport(data.period.type, data.period.prevAnchorDate)
              }
              disabled={isLoading}
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline ml-1">Previous</span>
            </Button>

            {data.period.type === "monthly" ? (
              <Input
                type="month"
                value={data.period.anchorDate.slice(0, 7)}
                max={data.todayDate.slice(0, 7)}
                onChange={(e) => handleDateInputChange(e.target.value)}
                className="h-8 w-40 text-xs sm:text-sm"
                aria-label="Select report month"
              />
            ) : (
              <Input
                type="date"
                value={data.period.anchorDate}
                max={data.todayDate}
                onChange={(e) => handleDateInputChange(e.target.value)}
                className="h-8 w-40 text-xs sm:text-sm"
                aria-label="Select report date"
              />
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void loadReport(data.period.type, data.period.nextAnchorDate)
              }
              disabled={isLoading || !data.period.canGoNext}
              aria-label="Next period"
            >
              <span className="hidden sm:inline mr-1">Next</span>
              <ChevronRight className="h-4 w-4" />
            </Button>

            {!data.period.isCurrentPeriod && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadReport(data.period.type, data.todayDate)}
                disabled={isLoading}
              >
                {currentJumpLabel}
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() =>
                void loadReport(data.period.type, data.period.anchorDate)
              }
              disabled={isLoading}
              aria-label="Refresh report"
            >
              <RefreshCw
                className={cn("h-4 w-4", isLoading && "animate-spin")}
              />
            </Button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Report Document Header (Visible on Screen & Print) */}
      <div
        data-print-card="true"
        className="rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-primary/15 text-primary border-primary/25 hover:bg-primary/15">
                {reportTitle}
              </Badge>
              <Badge variant="outline" className="text-xs font-mono">
                {data.period.from === data.period.to
                  ? data.period.from
                  : `${data.period.from} → ${data.period.to}`}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {data.timezone}
              </Badge>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {data.period.label}
            </h2>
          </div>

          {data.yearContext.wordOfYear && (
            <div className="rounded-xl border border-border/80 bg-muted/40 px-3.5 py-2 text-left sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {data.yearContext.year} North Star
              </p>
              <p className="text-sm font-semibold text-primary">
                {data.yearContext.wordOfYear}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Empty State when no records exist for the selected period */}
      {!data.hasAnyData && (
        <Card data-print-card="true" className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-2xl bg-muted p-3.5 text-muted-foreground">
              <Calendar className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">
              No recorded activity for {data.period.label}
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              There are no tasks, END notes, learning logs, milestones, or inbox
              events recorded in this period yet.
            </p>
            <div
              data-print-hide="true"
              className="mt-5 flex flex-wrap items-center justify-center gap-2"
            >
              <Link
                href="/end-note"
                className={buttonVariants({ variant: "default", size: "sm" })}
              >
                Open END Note
              </Link>
              <Link
                href="/home"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Go to Home
              </Link>
              {!data.period.isCurrentPeriod && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void loadReport(data.period.type, data.todayDate)
                  }
                >
                  Jump to {currentJumpLabel}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Tasks Completed"
          value={`${data.overview.completedTasks} / ${data.overview.totalTasks}`}
          subtext={`${data.overview.completionRate}% completion rate`}
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Focus Priorities"
          value={`${data.overview.focusTasksCompleted} / ${data.overview.focusTasksTotal}`}
          subtext={`${data.overview.pendingTasks} pending · ${data.overview.postponedTasks} postponed`}
          icon={Target}
          tone="primary"
        />
        <KpiCard
          label={
            data.period.type === "daily" ? "Day Rating" : "Consistency & Mood"
          }
          value={
            data.period.type === "daily"
              ? ratingOption
                ? `${ratingOption.emoji} ${ratingOption.value}/5`
                : "Not rated"
              : `${data.overview.consistencyRate}%`
          }
          subtext={
            data.period.type === "daily"
              ? data.dailyNote?.mood
                ? `Mood: ${data.dailyNote.mood}`
                : "No mood logged"
              : `${data.overview.activeDays}/${data.period.elapsedDays} active days · ${data.overview.averageDayRating !== null ? `${data.overview.averageDayRating}/5 avg` : "no ratings"}`
          }
          icon={Flame}
          tone="warning"
        />
        <KpiCard
          label="Learning & Milestones"
          value={`${data.overview.journalEntriesCount} logs`}
          subtext={`${data.overview.learningCompletedCount} topics · ${data.overview.milestonesCompletedCount} milestones done`}
          icon={GraduationCap}
          tone="default"
        />
      </div>

      {/* Daily Summary & Reflection (Daily Report) */}
      {data.period.type === "daily" && (
        <Card data-print-card="true">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">
                  Daily Summary & Reflection
                </CardTitle>
              </div>
              {data.dailyNote && (
                <div className="flex items-center gap-2">
                  {data.dailyNote.mood && (
                    <Badge variant="secondary" className="capitalize">
                      Mood: {data.dailyNote.mood}
                    </Badge>
                  )}
                  {ratingOption && (
                    <Badge variant="outline">
                      {ratingOption.emoji} {ratingOption.label} (
                      {ratingOption.value}/5)
                    </Badge>
                  )}
                  <Badge variant="outline" className="capitalize">
                    {data.dailyNote.lifecycleStatus.replace("_", " ")}
                  </Badge>
                </div>
              )}
            </div>
            {data.dailyNote?.slogan && (
              <CardDescription className="italic">
                &ldquo;{data.dailyNote.slogan}&rdquo;
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {!data.dailyNote ? (
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border p-4 sm:flex-row sm:items-center">
                <p className="text-sm text-muted-foreground">
                  No END Note has been written for {data.period.label}.
                </p>
                <Link
                  data-print-hide="true"
                  href={`/end-note?date=${data.period.from}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Write END Note
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[
                  { label: "Overall Summary", value: data.dailyNote.overallSummary },
                  {
                    label: "Accomplishments",
                    value: data.dailyNote.accomplishmentsNote,
                  },
                  { label: "What Went Well", value: data.dailyNote.wentWellNote },
                  { label: "Challenges", value: data.dailyNote.challengesNote },
                  { label: "Learning Note", value: data.dailyNote.learningNote },
                  { label: "Pending / Carry-Over", value: data.dailyNote.pendingNote },
                  { label: "Unplanned Work", value: data.dailyNote.unplannedNote },
                  { label: "Tomorrow Intention", value: data.dailyNote.tomorrowNote },
                  ...data.dailyNote.customSections.map((s) => ({
                    label: s.title,
                    value: s.content,
                  })),
                ]
                  .filter((entry) => entry.value && entry.value.trim().length > 0)
                  .map((entry) => (
                    <div
                      key={entry.label}
                      className="rounded-xl border border-border/70 bg-muted/25 p-3.5"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {entry.label}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">
                        {entry.value}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Weekly / Monthly Charts */}
      {data.period.type !== "daily" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card
            data-print-card="true"
            className={
              data.period.type === "monthly" ? "lg:col-span-2" : "lg:col-span-2"
            }
          >
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">
                  {data.period.type === "weekly"
                    ? "Daily Task Breakdown (Mon–Sun)"
                    : "Daily Task Activity Across Month"}
                </CardTitle>
              </div>
              <CardDescription>
                Completed, pending, and postponed activities by day
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReportDailyActivityChart data={data.dailyTrend} />
            </CardContent>
          </Card>

          {data.period.type === "monthly" ? (
            <Card data-print-card="true">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Weekly Completion Trend
                </CardTitle>
                <CardDescription>
                  Completion rate progression across weeks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ReportWeeklyTrendChart data={data.weeklyTrend} />
              </CardContent>
            </Card>
          ) : (
            <Card data-print-card="true">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mood & Rating Summary</CardTitle>
                <CardDescription>
                  Logged moods and daily ratings in this week
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.moodDistribution.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No moods logged in END Notes this week.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.moodDistribution.map((m) => (
                      <div
                        key={m.mood}
                        className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-sm"
                      >
                        <span className="font-medium capitalize">{m.label}</span>
                        <Badge variant="secondary">
                          {m.count} {m.count === 1 ? "day" : "days"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Highlights & Areas for Improvement */}
      {(data.achievements.length > 0 || data.areasForImprovement.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card data-print-card="true">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-success" />
                <CardTitle className="text-base">
                  {data.period.type === "daily"
                    ? "Key Achievements"
                    : data.period.type === "weekly"
                      ? "Weekly Highlights"
                      : "Monthly Achievements"}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {data.achievements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No completed achievements recorded yet for this period.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {data.achievements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card data-print-card="true">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-warning" />
                <CardTitle className="text-base">
                  {data.period.type === "daily"
                    ? "Attention & Carry-Over"
                    : data.period.type === "weekly"
                      ? "Challenges & Bottlenecks"
                      : "Areas for Improvement"}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {data.areasForImprovement.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No bottlenecks or postponed items flagged in this period.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {data.areasForImprovement.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Weekly / Monthly Note Reflections */}
      {data.period.type !== "daily" && data.noteHighlights.length > 0 && (
        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">
                END Note Reflections & Highlights
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.noteHighlights.map((note) => {
              const rating = getDayRatingOption(note.dayRating);
              return (
                <div
                  key={note.localDate}
                  className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold font-mono text-foreground">
                      {note.localDate}
                    </span>
                    {note.mood && (
                      <Badge variant="secondary" className="text-[10px] capitalize">
                        {note.mood}
                      </Badge>
                    )}
                    {rating && (
                      <Badge variant="outline" className="text-[10px]">
                        {rating.emoji} {rating.value}/5
                      </Badge>
                    )}
                  </div>
                  {note.highlights.map((h, i) => (
                    <p key={`h-${i}`} className="text-sm text-foreground">
                      <span className="font-medium text-success">Win: </span>
                      {h}
                    </p>
                  ))}
                  {note.challenges.map((c, i) => (
                    <p key={`c-${i}`} className="text-sm text-muted-foreground">
                      <span className="font-medium text-warning">Challenge: </span>
                      {c}
                    </p>
                  ))}
                  {note.learningNotes.map((l, i) => (
                    <p key={`l-${i}`} className="text-sm text-muted-foreground">
                      <span className="font-medium text-primary">Learned: </span>
                      {l}
                    </p>
                  ))}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Tasks: Completed vs Pending & Postponed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                Completed Tasks ({data.completedActivities.length})
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {data.overview.plannedTasks} planned ·{" "}
                {data.overview.unplannedTasks} unplanned
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.completedActivities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tasks completed during this period.
              </p>
            ) : (
              data.completedActivities.map((item) => (
                <TaskRow key={item.id} item={item} />
              ))
            )}
          </CardContent>
        </Card>

        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                Pending & Postponed ({data.pendingActivities.length + data.postponedActivities.length})
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                Deduplicated
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.pendingActivities.length === 0 &&
            data.postponedActivities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No pending or postponed tasks in this period.
              </p>
            ) : (
              <>
                {data.pendingActivities.map((item) => (
                  <TaskRow key={`pend-${item.id}`} item={item} />
                ))}
                {data.postponedActivities.map((p) => (
                  <div
                    key={`post-${p.id}`}
                    className="rounded-xl border border-warning/30 bg-warning/5 px-3.5 py-2.5 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {p.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PriorityBadge priority={p.priority} />
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-warning/15 text-warning border-warning/25"
                        >
                          Postponed {p.postponementCount}x
                        </Badge>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Scheduled: {p.scheduledDate}
                      {p.movedToDate ? ` → Moved to ${p.movedToDate}` : ""}
                      {p.latestReason ? ` · Reason: ${p.latestReason}` : ""}
                    </p>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Learning Progress */}
      <Card data-print-card="true">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Learning Progress</CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline">
                {data.learning.completedItems.length} completed
              </Badge>
              <Badge variant="outline">
                {data.learning.journalEntries.length} journal logs
              </Badge>
              <Badge variant="outline">
                {data.learning.referencesAdded.length} references
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.learning.domainBreakdown.length > 0 && (
            <ReportDomainLearningChart data={data.learning.domainBreakdown} />
          )}

          {data.learning.completedItems.length === 0 &&
          data.learning.journalEntries.length === 0 &&
          data.learning.referencesAdded.length === 0 &&
          data.learning.activeItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No learning activity recorded for this period.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Journal Entries & Takeaways
                </p>
                {data.learning.journalEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No journal entries logged in this period.
                  </p>
                ) : (
                  data.learning.journalEntries.slice(0, 8).map((j) => (
                    <div
                      key={j.id}
                      className="rounded-xl border border-border/70 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {j.learningItemTitle}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground">
                          {j.entryDate}
                        </span>
                      </div>
                      {j.title && (
                        <p className="text-xs font-medium text-primary">
                          {j.title}
                        </p>
                      )}
                      {j.whatLearned && (
                        <p className="text-xs text-muted-foreground">
                          {j.whatLearned}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Topics Completed & In Progress
                </p>
                {data.learning.completedItems.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-success/25 bg-success/5 px-3 py-2 text-sm"
                  >
                    <span className="font-medium truncate">{l.title}</span>
                    <Badge className="bg-success/15 text-success border-success/25">
                      Completed
                    </Badge>
                  </div>
                ))}
                {data.learning.activeItems.slice(0, 6).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-sm"
                  >
                    <span className="truncate">{l.title}</span>
                    <Badge variant="outline" className="text-xs">
                      {l.domainName ?? "In Progress"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Milestones & This Year's Goals */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Milestones Progress</CardTitle>
              </div>
              <Link
                data-print-hide="true"
                href="/milestones"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.milestones.completedInPeriod.length === 0 &&
            data.milestones.activeMilestones.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No milestones active or completed in this period.
              </p>
            ) : (
              <>
                {data.milestones.completedInPeriod.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-success/30 bg-success/5 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{m.title}</span>
                      <Badge className="bg-success/15 text-success border-success/25">
                        Completed
                      </Badge>
                    </div>
                  </div>
                ))}
                {data.milestones.activeMilestones.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-border/70 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{m.title}</span>
                      <div className="flex items-center gap-1.5">
                        {m.isOverdue && (
                          <Badge variant="destructive" className="text-[10px]">
                            Overdue
                          </Badge>
                        )}
                        <span className="text-xs font-semibold tabular-nums">
                          {m.completionPercentage}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${m.completionPercentage}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Tasks: {m.completedTasks}/{m.totalTasks} · Learning:{" "}
                      {m.completedLearning}/{m.totalLearning}
                      {m.targetDate ? ` · Target: ${m.targetDate}` : ""}
                    </p>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">
                  {data.yearContext.year} Goals (Aim of the Year)
                </CardTitle>
              </div>
              <Link
                data-print-hide="true"
                href="/aim-of-year"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                Open Blueprint <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.yearContext.northStarMantra && (
              <CardDescription className="italic">
                {data.yearContext.northStarMantra}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.yearContext.goals.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No annual goals configured for {data.yearContext.year}.
              </p>
            ) : (
              data.yearContext.goals.slice(0, 6).map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-border/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-medium truncate block">
                        {g.title}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {g.pillar} · {g.quarter}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs tabular-nums">
                      {g.currentValue}/{g.targetValue} {g.unit} ({g.progressPercent}%)
                    </Badge>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-chart-1"
                      style={{ width: `${g.progressPercent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Inbox & Tomorrow's Focus / Upcoming Tasks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Inbox Activity</CardTitle>
              </div>
              <Link
                data-print-hide="true"
                href="/inbox"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                Open Inbox <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <CardDescription>
              {data.inbox.capturedInPeriod.length} captured ·{" "}
              {data.inbox.processedInPeriod.length} processed ·{" "}
              {data.inbox.unprocessedBacklogCount} waiting in backlog
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.inbox.capturedInPeriod.length === 0 &&
            data.inbox.processedInPeriod.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No inbox captures or conversions in this period.
              </p>
            ) : (
              [...data.inbox.capturedInPeriod, ...data.inbox.processedInPeriod]
                .filter(
                  (item, index, arr) =>
                    arr.findIndex((other) => other.id === item.id) === index
                )
                .slice(0, 6)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{item.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {item.suggestedType}
                      </Badge>
                      <Badge
                        variant={
                          item.status === "processed" ? "secondary" : "outline"
                        }
                        className="text-[10px] capitalize"
                      >
                        {item.status}
                      </Badge>
                    </div>
                  </div>
                ))
            )}
          </CardContent>
        </Card>

        <Card data-print-card="true">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">
                  Tomorrow&apos;s Focus & Next Plan ({data.upcoming.nextDate})
                </CardTitle>
              </div>
              <Link
                data-print-hide="true"
                href={`/tomorrows-focus?date=${data.upcoming.nextDate}`}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                Plan Next Day <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.upcoming.intentionNote && (
              <CardDescription>{data.upcoming.intentionNote}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {data.upcoming.tomorrowsFocus.length === 0 &&
            data.upcoming.tomorrowsOtherTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tasks scheduled yet for {data.upcoming.nextDate}.
              </p>
            ) : (
              <>
                {data.upcoming.tomorrowsFocus.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge className="bg-primary/15 text-primary border-primary/25 text-[10px]">
                        Top Focus
                      </Badge>
                      <span className="truncate font-medium">{t.title}</span>
                    </div>
                    <PriorityBadge priority={t.priority} />
                  </div>
                ))}
                {data.upcoming.tomorrowsOtherTasks.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-sm"
                  >
                    <span className="truncate">{t.title}</span>
                    <PriorityBadge priority={t.priority} />
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
