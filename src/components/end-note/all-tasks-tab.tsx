"use client";

import { useMemo, useState } from "react";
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
  ArrowUpDown,
  ArrowUpRight,
  CalendarArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  Repeat,
  Search,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
} from "@/types/end-note";
import { ActivityItemRow } from "./activity-item-row";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function AllTasksTab({
  allActivities,
  todayDate,
  onStatusChange,
  onUpdateActivity,
  onDeleteActivity,
  onPostponeClick,
  onHistoryClick,
  onOpenDate,
}: {
  allActivities: DailyActivityRecord[];
  todayDate: string;
  onStatusChange: (activityId: string, status: ActivityStatus) => void;
  onUpdateActivity: (
    activityId: string,
    patch: {
      title?: string;
      notes?: string;
      priority?: ActivityPriority;
      isFocus?: boolean;
    }
  ) => void;
  onDeleteActivity: (activityId: string) => void;
  onPostponeClick: (activity: DailyActivityRecord) => void;
  onHistoryClick?: (activity: DailyActivityRecord) => void;
  onOpenDate: (date: string, targetTab?: "plan" | "eod") => void;
}) {
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(parseISO(todayDate))
  );
  const [calendarDate, setCalendarDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [postponedOnly, setPostponedOnly] = useState(false);
  const [recurringOnly, setRecurringOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"date_desc" | "most_postponed">(
    "date_desc"
  );
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const taskStatsByDate = useMemo(() => {
    const map = new Map<
      string,
      { total: number; pending: number; completed: number }
    >();
    for (const act of allActivities) {
      const curr = map.get(act.scheduledDate) ?? {
        total: 0,
        pending: 0,
        completed: 0,
      };
      curr.total += 1;
      if (act.status === "completed") curr.completed += 1;
      if (act.status === "pending" || act.status === "in_progress")
        curr.pending += 1;
      map.set(act.scheduledDate, curr);
    }
    return map;
  }, [allActivities]);

  const calendarDays = useMemo(() => {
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
    return days;
  }, [viewMonth]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allActivities.filter((item) => {
      if (calendarDate && item.scheduledDate !== calendarDate) return false;
      if (fromDate && item.scheduledDate < fromDate) return false;
      if (toDate && item.scheduledDate > toDate) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (kindFilter !== "all" && item.activityKind !== kindFilter)
        return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter)
        return false;
      if (postponedOnly && item.postponementCount <= 0) return false;
      if (recurringOnly && !item.recurrenceRuleId) return false;
      if (q) {
        const haystack = `${item.title} ${item.notes} ${item.scheduledDate}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    allActivities,
    calendarDate,
    fromDate,
    toDate,
    statusFilter,
    kindFilter,
    priorityFilter,
    postponedOnly,
    recurringOnly,
    searchQuery,
  ]);

  const sortedMostPostponed = useMemo(() => {
    if (sortBy !== "most_postponed") return [];
    return [...filteredTasks].sort((a, b) => {
      if (b.postponementCount !== a.postponementCount) {
        return b.postponementCount - a.postponementCount;
      }
      if (b.scheduledDate !== a.scheduledDate) {
        return b.scheduledDate.localeCompare(a.scheduledDate);
      }
      return a.sortOrder - b.sortOrder;
    });
  }, [filteredTasks, sortBy]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, DailyActivityRecord[]>();
    for (const item of filteredTasks) {
      const list = groups.get(item.scheduledDate) ?? [];
      list.push(item);
      groups.set(item.scheduledDate, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) =>
      b.localeCompare(a)
    );
  }, [filteredTasks]);

  const summaryCounts = useMemo(() => {
    let active = 0;
    let completed = 0;
    let postponed = 0;
    for (const t of filteredTasks) {
      if (t.status === "completed") completed += 1;
      else if (t.status === "postponed") postponed += 1;
      else if (t.status !== "cancelled") active += 1;
    }
    return { total: filteredTasks.length, active, completed, postponed };
  }, [filteredTasks]);

  const hasActiveFilters = Boolean(
    calendarDate ||
      searchQuery.trim() ||
      statusFilter !== "all" ||
      kindFilter !== "all" ||
      priorityFilter !== "all" ||
      postponedOnly ||
      recurringOnly ||
      sortBy !== "date_desc" ||
      fromDate ||
      toDate
  );

  function clearAllFilters() {
    setCalendarDate("");
    setSearchQuery("");
    setStatusFilter("all");
    setKindFilter("all");
    setPriorityFilter("all");
    setPostponedOnly(false);
    setRecurringOnly(false);
    setSortBy("date_desc");
    setFromDate("");
    setToDate("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
      {/* Left: Calendar Filter */}
      <aside className="space-y-4">
        <Card className="border-border/80 shadow-2xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-1.5 text-sm">
                <CalendarDays className="h-4 w-4 text-primary" />
                {format(viewMonth, "MMMM yyyy")}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Previous month"
                  onClick={() => setViewMonth((m) => subMonths(m, 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Next month"
                  onClick={() => setViewMonth((m) => addMonths(m, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <CardDescription className="text-xs">
              Click a date to filter tasks for that day, or click again to show
              all dates.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day) => {
                const iso = format(day, "yyyy-MM-dd");
                const inMonth = isSameMonth(day, viewMonth);
                const isToday = iso === todayDate;
                const isSelected = iso === calendarDate;
                const stat = taskStatsByDate.get(iso);
                const hasTasks = Boolean(stat && stat.total > 0);
                const hasPending = Boolean(stat && stat.pending > 0);

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() =>
                      setCalendarDate((prev) => (prev === iso ? "" : iso))
                    }
                    title={
                      stat
                        ? `${iso} — ${stat.completed}/${stat.total} completed`
                        : `${iso} — No tasks`
                    }
                    className={cn(
                      "relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      !inMonth && "text-muted-foreground/40",
                      inMonth && "text-foreground hover:bg-muted",
                      isToday &&
                        !isSelected &&
                        "ring-1 ring-primary/50 font-semibold",
                      isSelected &&
                        "bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                    )}
                  >
                    <span>{format(day, "d")}</span>
                    <span
                      className={cn(
                        "mt-0.5 h-1.5 w-1.5 rounded-full",
                        hasTasks
                          ? isSelected
                            ? "bg-primary-foreground"
                            : hasPending
                              ? "bg-warning"
                              : "bg-success"
                          : "bg-transparent"
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-warning" />
                Pending tasks
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-success" />
                All completed
              </span>
            </div>

            {calendarDate && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setCalendarDate("")}
                className="w-full"
              >
                Show all dates
              </Button>
            )}
          </CardContent>
        </Card>
      </aside>

      {/* Right: Search, Filters & Grouped Task List */}
      <div className="space-y-4">
        <Card className="border-border/80 shadow-2xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListTodo className="h-4 w-4 text-primary" />
                All Tasks &amp; Activities ({summaryCounts.total})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-xs">
                  {summaryCounts.active} Active
                </Badge>
                <Badge
                  variant="outline"
                  className="border-success/40 bg-success/10 text-xs text-success"
                >
                  {summaryCounts.completed} Done
                </Badge>
                {summaryCounts.postponed > 0 && (
                  <Badge
                    variant="outline"
                    className="border-warning/40 bg-warning/10 text-xs text-warning"
                  >
                    {summaryCounts.postponed} Postponed
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-0">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks across all days..."
                  className="pl-9"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All statuses</option>
                <option value="pending">Planned / Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="postponed">Postponed</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select
                aria-label="Filter by kind"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Planned &amp; Unplanned</option>
                <option value="planned">Planned only</option>
                <option value="unplanned">Unplanned only</option>
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "date_desc" | "most_postponed")
                }
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="date_desc">Sort: Newest date</option>
                <option value="most_postponed">Sort: Most postponed</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Button
                type="button"
                variant={postponedOnly ? "default" : "outline"}
                size="xs"
                onClick={() => setPostponedOnly((prev) => !prev)}
                aria-pressed={postponedOnly}
                className="gap-1.5"
              >
                <CalendarArrowUp className="h-3.5 w-3.5" />
                Has postponements
              </Button>
              <Button
                type="button"
                variant={recurringOnly ? "default" : "outline"}
                size="xs"
                onClick={() => setRecurringOnly((prev) => !prev)}
                aria-pressed={recurringOnly}
                className="gap-1.5"
              >
                <Repeat className="h-3.5 w-3.5" />
                Recurring only
              </Button>
              <span className="text-muted-foreground">Date range:</span>
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 w-auto text-xs"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 w-auto text-xs"
              />
              {calendarDate && (
                <Badge variant="secondary" className="gap-1">
                  Day: {format(parseISO(calendarDate), "MMM d, yyyy")}
                </Badge>
              )}
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={clearAllFilters}
                  className="gap-1 text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {filteredTasks.length === 0 ? (
          <Card className="border-border/80 shadow-2xs">
            <CardContent className="p-8 text-center">
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "No tasks match your filters"
                  : "No tasks recorded yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Try clearing your date, status, or search filters."
                  : "Add planned tasks in Today's Plan or unplanned activities in End of Day."}
              </p>
            </CardContent>
          </Card>
        ) : sortBy === "most_postponed" ? (
          <Card className="border-border/80 shadow-2xs">
            <CardHeader className="pb-2.5">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold text-primary">
                <ArrowUpDown className="h-4 w-4" />
                Sorted by Most Postponed ({sortedMostPostponed.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Tasks ranked by highest postponement count, then most recent date.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {sortedMostPostponed.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
                    <span>
                      {format(parseISO(item.scheduledDate), "EEE, MMM d, yyyy")}
                      {item.scheduledDate === todayDate ? " · Today" : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenDate(item.scheduledDate, "plan")}
                      className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                    >
                      Open day
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                  <ActivityItemRow
                    activity={item}
                    pendingLabel={
                      item.activityKind === "planned" ? "Planned" : "Pending"
                    }
                    showFocusToggle
                    onStatusChange={onStatusChange}
                    onUpdate={onUpdateActivity}
                    onDelete={onDeleteActivity}
                    onPostponeClick={onPostponeClick}
                    onHistoryClick={onHistoryClick}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupedByDate.map(([dateStr, items]) => (
              <Card key={dateStr} className="border-border/80 shadow-2xs">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2.5">
                  <div>
                    <CardTitle className="text-sm font-semibold text-primary">
                      {format(parseISO(dateStr), "EEEE, MMM d, yyyy")}
                      {dateStr === todayDate ? " · Today" : ""}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {items.filter((i) => i.status === "completed").length} of{" "}
                      {items.length} completed
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onOpenDate(dateStr, "plan")}
                    className="gap-1"
                  >
                    Open day
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5 pt-0">
                  {items.map((item) => (
                    <ActivityItemRow
                      key={item.id}
                      activity={item}
                      pendingLabel={
                        item.activityKind === "planned" ? "Planned" : "Pending"
                      }
                      showFocusToggle
                      onStatusChange={onStatusChange}
                      onUpdate={onUpdateActivity}
                      onDelete={onDeleteActivity}
                      onPostponeClick={onPostponeClick}
                      onHistoryClick={onHistoryClick}
                    />
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
