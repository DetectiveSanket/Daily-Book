"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import {
  ArrowRight,
  BarChart3,
  Inbox,
  Lightbulb,
  Plus,
  Target,
  TrendingUp,
} from "lucide-react";
import { INBOX_TYPE_MAP } from "@/components/inbox/inbox-constants";
import { useQuickCapture } from "@/components/inbox/quick-capture-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { DashboardMetrics, WeeklyActivityPoint } from "@/types/dashboard";
import type { InboxSummarySeed } from "@/types/inbox";
import type { HomeTomorrowsFocusSummary } from "@/types/tomorrows-focus";
import { WeeklyActivityChart } from "./weekly-activity-chart";

export function RightInfoPanel({
  metrics,
  weeklyData,
  weekOffset,
  quickTips,
  inboxSummary,
  tomorrowsFocus,
  onWeekOffsetChange,
}: {
  metrics: DashboardMetrics;
  weeklyData: WeeklyActivityPoint[];
  weekOffset: 0 | -1;
  quickTips: string[];
  inboxSummary?: InboxSummarySeed;
  tomorrowsFocus?: HomeTomorrowsFocusSummary;
  onWeekOffsetChange: (offset: 0 | -1) => void;
}) {
  const { openQuickCapture, unprocessedCount, subscribeCaptured } =
    useQuickCapture();

  const [capturedAdditions, setCapturedAdditions] = useState<
    NonNullable<InboxSummarySeed["recentItems"]>
  >([]);

  useEffect(() => {
    return subscribeCaptured((item) => {
      if (item.status !== "new") return;
      setCapturedAdditions((prev) => {
        if (prev.some((i) => i.id === item.id)) return prev;
        return [item, ...prev];
      });
    });
  }, [subscribeCaptured]);

  const recentInboxItems = [
    ...capturedAdditions,
    ...(inboxSummary?.recentItems ?? []).filter(
      (i) => !capturedAdditions.some((a) => a.id === i.id)
    ),
  ].slice(0, 3);

  const displayUnprocessedCount =
    inboxSummary !== undefined
      ? Math.max(unprocessedCount, inboxSummary.unprocessedCount)
      : unprocessedCount;

  return (
    <div className="space-y-4">
      {/* Tomorrow's Focus Card */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Target className="h-3.5 w-3.5 text-primary" />
              Tomorrow&apos;s Focus
            </p>
            <Badge variant="secondary" className="text-[10px] tabular-nums">
              {tomorrowsFocus?.totalPlannedCount ?? 0} planned
            </Badge>
          </div>
          {tomorrowsFocus?.tomorrowDate && (
            <p className="text-xs font-medium text-foreground">
              {format(parseISO(tomorrowsFocus.tomorrowDate), "EEE, MMM d")}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {tomorrowsFocus && tomorrowsFocus.topPriorities.length > 0 ? (
            <ul className="space-y-1.5">
              {tomorrowsFocus.topPriorities.map((p, idx) => (
                <li
                  key={p.id}
                  className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/[0.04] px-2.5 py-1.5 text-xs"
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-primary text-[10px] font-bold text-primary-foreground">
                    {idx + 1}
                  </span>
                  <span className="truncate font-medium text-foreground">
                    {p.title}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              No priorities set for tomorrow yet. Pick your top 3 before ending
              today.
            </p>
          )}

          <Link
            href="/tomorrows-focus"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "h-8 w-full gap-1.5 text-xs",
            })}
          >
            {tomorrowsFocus && tomorrowsFocus.totalPlannedCount > 0
              ? "Edit tomorrow's plan"
              : "Plan tomorrow"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardContent>
      </Card>

      {/* Quick Capture / Inbox Preview */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Inbox className="h-3.5 w-3.5 text-primary" />
              Inbox
            </p>
            <Badge variant="secondary" className="text-[10px] tabular-nums">
              {displayUnprocessedCount} unprocessed
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {recentInboxItems.length > 0 ? (
            <ul className="space-y-2">
              {recentInboxItems.map((item) => {
                const typeMeta = INBOX_TYPE_MAP[item.suggestedType];
                const TypeIcon = typeMeta.icon;
                return (
                  <li
                    key={item.id}
                    className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                        <TypeIcon
                          className={`h-3 w-3 ${typeMeta.accentClass}`}
                        />
                        {typeMeta.shortLabel}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(item.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-medium text-foreground">
                      {item.title}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              Inbox is clear. Capture stray thoughts or tasks anytime.
            </p>
          )}

          <div className="flex items-center gap-2 pt-0.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openQuickCapture()}
              className="h-8 flex-1 gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Quick Capture
            </Button>
            <Link
              href="/inbox"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "h-8 gap-1 px-2.5 text-xs text-primary",
              })}
            >
              Inbox
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </CardContent>
      </Card>
      {/* Weekly Activity Graph */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <BarChart3 className="h-3.5 w-3.5 text-primary" />
              Weekly Activity
            </p>
            <select
              aria-label="Weekly activity range"
              value={weekOffset}
              onChange={(e) =>
                onWeekOffsetChange(Number(e.target.value) as 0 | -1)
              }
              className="h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value={0}>This week</option>
              <option value={-1}>Last week</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <WeeklyActivityChart data={weeklyData} />
          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-success" />
              Done
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-warning" />
              Pending
            </span>
          </div>
        </CardContent>
      </Card>

      {/* All-Time Statistics */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="pb-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5 text-primary" />
            All-Time Stats
          </p>
        </CardHeader>
        <CardContent className="divide-y divide-border text-sm">
          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground">Total tasks</span>
            <span className="font-semibold tabular-nums">
              {metrics.allTimeTotal}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground">Completed</span>
            <span className="font-semibold text-success tabular-nums">
              {metrics.allTimeCompleted}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground">Active days</span>
            <span className="font-semibold tabular-nums">
              {metrics.activeDays}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground">Completion rate</span>
            <span className="font-semibold text-warning tabular-nums">
              {metrics.allTimeCompletionRate}%
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Quick Tips */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="pb-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-warning" />
            Quick Tips
          </p>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            {quickTips.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
