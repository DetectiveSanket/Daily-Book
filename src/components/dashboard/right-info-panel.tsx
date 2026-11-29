"use client";

import { BarChart3, Lightbulb, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { DashboardMetrics, WeeklyActivityPoint } from "@/types/dashboard";
import { WeeklyActivityChart } from "./weekly-activity-chart";

export function RightInfoPanel({
  metrics,
  weeklyData,
  weekOffset,
  quickTips,
  onWeekOffsetChange,
}: {
  metrics: DashboardMetrics;
  weeklyData: WeeklyActivityPoint[];
  weekOffset: 0 | -1;
  quickTips: string[];
  onWeekOffsetChange: (offset: 0 | -1) => void;
}) {
  return (
    <div className="space-y-4">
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
