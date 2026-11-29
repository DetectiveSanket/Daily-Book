"use client";

import { useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DashboardCategory } from "@/types/dashboard";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const ACCENT_DOT_MAP: Record<DashboardCategory["accent"], string> = {
  teal: "bg-primary",
  amber: "bg-warning",
  emerald: "bg-success",
  sky: "bg-sky-500",
  slate: "bg-muted-foreground",
};

export function CalendarPanel({
  selectedDate,
  todayDate,
  activityDates,
  categories,
  selectedCategory,
  categoryCounts,
  onSelectDate,
  onSelectCategory,
}: {
  selectedDate: string;
  todayDate: string;
  activityDates: Set<string>;
  categories: DashboardCategory[];
  selectedCategory: string;
  categoryCounts: Record<string, number>;
  onSelectDate: (date: string) => void;
  onSelectCategory: (category: string) => void;
}) {
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(parseISO(selectedDate))
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  function handleTodayClick() {
    setViewMonth(startOfMonth(parseISO(todayDate)));
    onSelectDate(todayDate);
  }

  return (
    <div className="space-y-4">
      {/* Mobile collapsible trigger */}
      <div className="xl:hidden">
        <Button
          type="button"
          variant="outline"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="w-full justify-between bg-card"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <CalendarDays className="h-4 w-4 text-primary" />
            Calendar &amp; Categories ({format(parseISO(selectedDate), "MMM d")})
          </span>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      </div>

      <div className={cn("space-y-4", mobileOpen ? "block" : "hidden xl:block")}>
        {/* Monthly Calendar */}
        <Card className="border-border shadow-2xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Calendar
                </p>
                <CardTitle className="mt-0.5 text-base font-semibold">
                  {format(viewMonth, "MMMM yyyy")}
                </CardTitle>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Previous month"
                  className="h-8 w-8 rounded-lg"
                  onClick={() => setViewMonth((m) => subMonths(m, 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Next month"
                  className="h-8 w-8 rounded-lg"
                  onClick={() => setViewMonth((m) => addMonths(m, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const dateKey = format(day, "yyyy-MM-dd");
                const inMonth = isSameMonth(day, viewMonth);
                const isSelected = dateKey === selectedDate;
                const isToday = dateKey === todayDate;
                const hasActivity = activityDates.has(dateKey);

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => onSelectDate(dateKey)}
                    aria-label={format(day, "EEEE, MMMM d, yyyy")}
                    aria-pressed={isSelected}
                    className={cn(
                      "relative flex h-9 w-full flex-col items-center justify-center rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      !inMonth && "text-muted-foreground/40",
                      inMonth &&
                        !isSelected &&
                        "text-foreground hover:bg-muted",
                      isToday &&
                        !isSelected &&
                        "border border-primary/50 text-primary font-semibold",
                      isSelected &&
                        "bg-primary text-primary-foreground font-semibold shadow-2xs"
                    )}
                  >
                    <span>{format(day, "d")}</span>
                    {hasActivity && (
                      <span
                        className={cn(
                          "mt-0.5 h-1 w-1 rounded-full",
                          isSelected
                            ? "bg-primary-foreground"
                            : "bg-warning"
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-1.5 text-xs"
              onClick={handleTodayClick}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Today
            </Button>
          </CardContent>
        </Card>

        {/* Categories Filter Panel */}
        <Card className="border-border shadow-2xs">
          <CardHeader className="pb-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Categories
            </p>
          </CardHeader>
          <CardContent className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectCategory("all")}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                selectedCategory === "all"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>All categories</span>
              <span className="tabular-nums">
                {Object.values(categoryCounts).reduce((a, b) => a + b, 0)}
              </span>
            </button>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.name;
              const count = categoryCounts[cat.name] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.name)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        ACCENT_DOT_MAP[cat.accent]
                      )}
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
