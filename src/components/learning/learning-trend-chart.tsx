"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LearningTrendPoint } from "@/types/learning";

type TrendMetricKey = "in_progress" | "completed" | "all" | "pending";

const TREND_METRICS: Array<{
  key: TrendMetricKey;
  label: string;
  color: string;
}> = [
  { key: "in_progress", label: "In Progress", color: "var(--primary)" },
  { key: "completed", label: "Completed", color: "var(--success)" },
  { key: "all", label: "All Topics", color: "var(--chart-4)" },
  { key: "pending", label: "Not Started", color: "var(--muted-foreground)" },
];

const emptySubscribe = () => () => {};

export function LearningTrendChart({
  data,
}: {
  data: LearningTrendPoint[];
}) {
  const [selectedMetric, setSelectedMetric] =
    useState<TrendMetricKey>("in_progress");

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeConfig =
    TREND_METRICS.find((m) => m.key === selectedMetric) ?? TREND_METRICS[0];

  const summary = useMemo(() => {
    let total = 0;
    let peak = 0;
    for (const point of data) {
      const val = point[selectedMetric];
      total += val;
      if (val > peak) peak = val;
    }
    const todayVal = data[data.length - 1]?.[selectedMetric] ?? 0;
    return { total, peak, todayVal };
  }, [data, selectedMetric]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              Learning Activity Trend
            </CardTitle>
            <CardDescription>
              Daily topic pulse over the last 14 days
            </CardDescription>
          </div>
          <div className="text-right text-xs text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">
              {summary.total}
            </span>{" "}
            total · Peak {summary.peak}/d · Today {summary.todayVal}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {TREND_METRICS.map((metric) => {
            const active = metric.key === selectedMetric;
            return (
              <button
                key={metric.key}
                type="button"
                onClick={() => setSelectedMetric(metric.key)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                )}
              >
                {metric.label}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        {!mounted ? (
          <div className="h-44 w-full animate-pulse rounded-lg bg-muted/60" />
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id={`learning-trend-${selectedMetric}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={activeConfig.color}
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="95%"
                      stopColor={activeConfig.color}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={18}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    borderColor: "var(--border)",
                    borderRadius: "0.625rem",
                    fontSize: "12px",
                    color: "var(--popover-foreground)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={selectedMetric}
                  name={activeConfig.label}
                  stroke={activeConfig.color}
                  strokeWidth={2}
                  fill={`url(#learning-trend-${selectedMetric})`}
                  dot={{ r: 2.5, fill: activeConfig.color, strokeWidth: 0 }}
                  activeDot={{ r: 4.5, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
