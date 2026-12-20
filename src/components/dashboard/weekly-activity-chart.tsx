"use client";

import { useMemo, useState } from "react";
import type { WeeklyActivityPoint } from "@/types/dashboard";

function computeNiceAxisTicks(maxTotal: number): {
  yMax: number;
  ticks: number[];
} {
  if (maxTotal <= 4) {
    const top = Math.max(4, maxTotal);
    return {
      yMax: top,
      ticks: Array.from({ length: top + 1 }, (_, idx) => top - idx),
    };
  }

  const step = Math.ceil(maxTotal / 4);
  const yMax = step * 4;
  return {
    yMax,
    ticks: [yMax, step * 3, step * 2, step, 0],
  };
}

export function WeeklyActivityChart({
  data,
}: {
  data: WeeklyActivityPoint[];
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const { yMax, ticks } = useMemo(() => {
    const maxTotal = data.reduce(
      (acc, item) => Math.max(acc, item.completed + item.pending),
      0
    );
    return computeNiceAxisTicks(maxTotal);
  }, [data]);

  const activePoint =
    hoveredIndex !== null && data[hoveredIndex] ? data[hoveredIndex] : null;

  return (
    <div
      className="relative h-44 w-full select-none pt-1.5"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <div className="flex h-full flex-col">
        {/* Plot Area (Y-axis + Grid + Stacked Bars) */}
        <div className="relative flex flex-1 min-h-0">
          {/* Integer Y-Axis Labels */}
          <div
            aria-hidden="true"
            className="flex w-6 shrink-0 flex-col justify-between pr-1.5 text-right text-[11px] leading-none text-muted-foreground tabular-nums"
          >
            {ticks.map((tick) => (
              <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
                {tick}
              </span>
            ))}
          </div>

          {/* Grid & Columns */}
          <div className="relative flex-1">
            {/* Horizontal Dashed Grid Lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-between"
            >
              {ticks.map((tick) => (
                <div
                  key={tick}
                  className="w-full border-t border-dashed border-border"
                />
              ))}
            </div>

            {/* 7 Day Stacked Bar Columns */}
            <div
              role="img"
              aria-label="Weekly completed and pending tasks chart"
              className="relative z-10 grid h-full grid-cols-7 gap-1 px-0.5"
            >
              {data.map((point, idx) => {
                const completedPct =
                  yMax > 0 ? Math.min(100, (point.completed / yMax) * 100) : 0;
                const pendingPct =
                  yMax > 0 ? Math.min(100, (point.pending / yMax) * 100) : 0;
                const isHovered = hoveredIndex === idx;

                return (
                  <div
                    key={`${point.date}-${point.day}`}
                    tabIndex={0}
                    aria-label={`${point.day}: ${point.completed} completed, ${point.pending} pending`}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onFocus={() => setHoveredIndex(idx)}
                    onBlur={() => setHoveredIndex(null)}
                    className={`group relative flex h-full flex-col items-center justify-end rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      isHovered ? "bg-muted/40" : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex h-full w-full max-w-[22px] flex-col justify-end">
                      {point.pending > 0 && (
                        <div
                          style={{ height: `${pendingPct}%` }}
                          className={`w-full bg-[var(--warning)] transition-[height] duration-200 rounded-t-[4px] ${
                            point.completed === 0 ? "rounded-b-[4px]" : ""
                          }`}
                        />
                      )}
                      {point.completed > 0 && (
                        <div
                          style={{ height: `${completedPct}%` }}
                          className={`w-full bg-[var(--success)] transition-[height] duration-200 rounded-b-[4px] ${
                            point.pending === 0 ? "rounded-t-[4px]" : ""
                          }`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Tooltip matching app popover theme */}
            {activePoint && hoveredIndex !== null && (
              <div
                role="tooltip"
                style={{
                  left: `${((hoveredIndex + 0.5) / Math.max(1, data.length)) * 100}%`,
                }}
                className={`pointer-events-none absolute top-1 z-20 min-w-[116px] rounded-[10px] border border-border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-md ${
                  hoveredIndex <= 1
                    ? "translate-x-0"
                    : hoveredIndex >= data.length - 2
                      ? "-translate-x-full"
                      : "-translate-x-1/2"
                }`}
              >
                <p className="mb-1 font-medium text-popover-foreground">
                  {activePoint.day}
                </p>
                <div className="space-y-0.5 text-[11px] tabular-nums">
                  <p className="text-[var(--success)]">
                    Completed : {activePoint.completed}
                  </p>
                  <p className="text-[var(--warning)]">
                    Pending : {activePoint.pending}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* X-Axis Day Labels */}
        <div className="mt-1.5 flex">
          <div className="w-6 shrink-0" aria-hidden="true" />
          <div className="grid flex-1 grid-cols-7 gap-1 px-0.5 text-center text-[11px] text-muted-foreground">
            {data.map((point) => (
              <span key={`label-${point.date}-${point.day}`} className="truncate">
                {point.day}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
