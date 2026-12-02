"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ReportDailyTrendPoint,
  ReportDomainBreakdownItem,
  ReportWeeklyTrendPoint,
} from "@/types/reports";

export function ReportDailyActivityChart({
  data,
}: {
  data: ReportDailyTrendPoint[];
}) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              borderRadius: "0.75rem",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="completed"
            name="Completed"
            fill="var(--chart-3)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="pending"
            name="Pending"
            fill="var(--chart-4)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="postponed"
            name="Postponed"
            fill="var(--chart-2)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportWeeklyTrendChart({
  data,
}: {
  data: ReportWeeklyTrendPoint[];
}) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
          <XAxis
            dataKey="weekLabel"
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              borderRadius: "0.75rem",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Line
            type="monotone"
            dataKey="completionRate"
            name="Completion Rate (%)"
            stroke="var(--chart-1)"
            strokeWidth={2.5}
            dot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportDomainLearningChart({
  data,
}: {
  data: ReportDomainBreakdownItem[];
}) {
  if (data.length === 0) return null;

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data.slice(0, 6)}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 12, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
          />
          <YAxis
            type="category"
            dataKey="domainName"
            width={100}
            tick={{ fontSize: 11 }}
            className="fill-muted-foreground"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              borderRadius: "0.75rem",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="completedItems"
            name="Completed"
            stackId="a"
            fill="var(--chart-3)"
          />
          <Bar
            dataKey="inProgressItems"
            name="In Progress"
            stackId="a"
            fill="var(--chart-4)"
          />
          <Bar
            dataKey="journalCount"
            name="Journal Logs"
            fill="var(--chart-2)"
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
