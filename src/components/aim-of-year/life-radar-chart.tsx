"use client";

import { useSyncExternalStore } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { LifePillarScore } from "@/types/aim-of-year";

const emptySubscribe = () => () => {};

const SHORT_LABELS: Record<string, string> = {
  "Career & Craft": "Career",
  "Health & Energy": "Health",
  "Learning & Mind": "Learning",
  "Wealth & Freedom": "Wealth",
  Relationships: "Relations",
  "Inner Peace": "Peace",
};

export function LifeRadarChart({ pillars }: { pillars: LifePillarScore[] }) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div className="h-[240px] w-full animate-pulse rounded-xl bg-muted/40" />
    );
  }

  const data = pillars.map((p) => ({
    subject: SHORT_LABELS[p.pillar] ?? p.pillar,
    fullPillar: p.pillar,
    Current: p.currentScore,
    Target: p.targetScore,
  }));

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 10]}
            tick={false}
            axisLine={false}
          />
          <Radar
            name="Year Target"
            dataKey="Target"
            stroke="var(--chart-2)"
            fill="var(--chart-2)"
            fillOpacity={0.14}
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <Radar
            name="Current Pulse"
            dataKey="Current"
            stroke="var(--chart-1)"
            fill="var(--chart-1)"
            fillOpacity={0.32}
            strokeWidth={2}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              borderRadius: "0.75rem",
              fontSize: "12px",
              color: "var(--foreground)",
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
