"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import type {
  DailyActivityHeatmapPoint,
  DailyCompletionTrendPoint,
  DomainLearningProgressItem,
  LearningActivityPoint,
  PlannedVsActualPoint,
  StatusBreakdownItem,
  TimePeriodProductivityPoint,
  WeekdayProductivityPoint,
  WeeklyCompletionTrendPoint,
  WeeklyConsistencyPoint,
} from "@/types/analytics";

const emptySubscribe = () => () => {};

function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  borderColor: "var(--border)",
  borderRadius: "0.625rem",
  fontSize: "12px",
  color: "var(--popover-foreground)",
};

const CHART_PALETTE = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--destructive)",
];

function ChartSkeleton({ heightClass = "h-60" }: { heightClass?: string }) {
  return (
    <div
      className={cn("w-full animate-pulse rounded-lg bg-muted/60", heightClass)}
    />
  );
}

export function CompletionTrendChart({
  data,
  mode,
}: {
  data: DailyCompletionTrendPoint[] | WeeklyCompletionTrendPoint[];
  mode: "daily" | "weekly";
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton />;

  const chartData = data.map((d) => ({
    label: d.label,
    completed: d.completed,
    pending: d.pending,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {mode === "daily" ? (
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--success)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--success)" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="pendingGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--warning)" stopOpacity={0.25} />
                <stop offset="95%" stopColor="var(--warning)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              minTickGap={18}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Area
              type="monotone"
              dataKey="completed"
              name="Completed"
              stroke="var(--success)"
              fill="url(#completedGrad)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="pending"
              name="Pending / Open"
              stroke="var(--warning)"
              fill="url(#pendingGrad)"
              strokeWidth={2}
            />
          </AreaChart>
        ) : (
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.35 }}
              contentStyle={TOOLTIP_STYLE}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar
              dataKey="completed"
              name="Completed"
              stackId="a"
              fill="var(--success)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="pending"
              name="Pending / Open"
              stackId="a"
              fill="var(--warning)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function PlannedVsActualChart({
  data,
}: {
  data: PlannedVsActualPoint[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton />;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            minTickGap={18}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="planned"
            name="Planned"
            fill="var(--chart-4)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="plannedCompleted"
            name="Planned Completed"
            fill="var(--success)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="unplannedCompleted"
            name="Unplanned Completed"
            fill="var(--chart-2)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeekdayProductivityChart({
  data,
}: {
  data: WeekdayProductivityPoint[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-52" />;

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Bar
            dataKey="completed"
            name="Completed"
            fill="var(--primary)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TimePeriodChart({
  data,
}: {
  data: TimePeriodProductivityPoint[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-52" />;

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="var(--border)"
          />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="period"
            width={72}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Bar
            dataKey="completed"
            name="Completions"
            fill="var(--chart-2)"
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDonutChart({
  data,
}: {
  data: StatusBreakdownItem[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-52" />;

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={76}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell
                key={entry.key}
                fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
              />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeeklyConsistencyChart({
  data,
}: {
  data: WeeklyConsistencyPoint[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-56" />;

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, 7]}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="activeDays"
            name="Active Days"
            fill="var(--primary)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="reviewedNotes"
            name="Reviewed END Notes"
            fill="var(--success)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DayRatingTrendChart({
  data,
}: {
  data: Array<{ date: string; label: string; rating: number }>;
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-48" />;

  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 12, left: -24, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            minTickGap={18}
          />
          <YAxis
            domain={[1, 5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line
            type="monotone"
            dataKey="rating"
            name="Day Rating"
            stroke="var(--chart-2)"
            strokeWidth={2.5}
            dot={{ r: 3, fill: "var(--chart-2)" }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ActivityHeatmapGrid({
  data,
}: {
  data: DailyActivityHeatmapPoint[];
}) {
  const levelClasses: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: "bg-muted/70 border-border/50",
    1: "bg-emerald-500/25 border-emerald-500/30",
    2: "bg-emerald-500/45 border-emerald-500/50",
    3: "bg-emerald-500/70 border-emerald-500/75",
    4: "bg-emerald-600 dark:bg-emerald-400 border-emerald-700/60",
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {data.map((pt) => (
          <div
            key={pt.date}
            title={`${pt.date}: ${Math.max(pt.completedTasks, pt.completedActivities)} completed, ${pt.journalEntries} journal, END Note: ${pt.endNoteStatus}${pt.dayRating ? `, Rating: ${pt.dayRating}/5` : ""}`}
            className={cn(
              "h-4 w-4 rounded-[4px] border transition-transform hover:scale-125",
              levelClasses[pt.level]
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {data[0]?.label ?? ""} — {data[data.length - 1]?.label ?? ""}
        </span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={cn(
                "inline-block h-3 w-3 rounded-[3px] border",
                levelClasses[lvl]
              )}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

export function LearningActivityChart({
  data,
}: {
  data: LearningActivityPoint[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton />;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            minTickGap={18}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="started"
            name="Started"
            stackId="learn"
            fill="var(--chart-4)"
          />
          <Bar
            dataKey="completed"
            name="Completed"
            stackId="learn"
            fill="var(--success)"
          />
          <Bar
            dataKey="journalEntries"
            name="Journal Notes"
            stackId="learn"
            fill="var(--primary)"
          />
          <Bar
            dataKey="referencesAdded"
            name="References"
            stackId="learn"
            fill="var(--chart-2)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DomainProgressChart({
  data,
}: {
  data: DomainLearningProgressItem[];
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton />;

  const topDomains = data.slice(0, 8);

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={topDomains}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="var(--border)"
          />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="domainName"
            width={118}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.35 }}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="completed"
            name="Completed"
            stackId="dom"
            fill="var(--success)"
          />
          <Bar
            dataKey="inProgress"
            name="In Progress"
            stackId="dom"
            fill="var(--primary)"
          />
          <Bar
            dataKey="pending"
            name="Pending"
            stackId="dom"
            fill="var(--chart-2)"
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PillarRadarChart({
  data,
}: {
  data: Array<{
    pillar: string;
    shortName: string;
    currentScore: number;
    targetScore: number;
  }>;
}) {
  const mounted = useIsMounted();
  if (!mounted) return <ChartSkeleton heightClass="h-64" />;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="shortName"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <PolarRadiusAxis
            domain={[0, 10]}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Radar
            name="Current"
            dataKey="currentScore"
            stroke="var(--primary)"
            fill="var(--primary)"
            fillOpacity={0.3}
          />
          <Radar
            name="Target"
            dataKey="targetScore"
            stroke="var(--chart-2)"
            fill="var(--chart-2)"
            fillOpacity={0.14}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
