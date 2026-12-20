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
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Paperclip,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { getEndNoteDetailAction } from "@/lib/actions/end-note";
import { getDayRatingOption } from "@/lib/constants/day-rating";
import { cn } from "@/lib/utils";
import type { DailyNoteMood, DailyNoteSummaryItem } from "@/types/end-note";
import dynamic from "next/dynamic";
import type { EndNoteDetailData } from "./end-note-detail-dialog";

const EndNoteDetailDialog = dynamic(
  () =>
    import("./end-note-detail-dialog").then((mod) => mod.EndNoteDetailDialog),
  { ssr: false }
);

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const LIFECYCLE_LABEL: Record<DailyNoteSummaryItem["lifecycleStatus"], string> = {
  draft: "Draft",
  in_progress: "In Progress",
  reviewed: "Reviewed",
};

function hasMeaningfulContent(note: DailyNoteSummaryItem): boolean {
  return Boolean(
    note.title.trim() ||
      note.overallSummary.trim() ||
      note.learningNote.trim() ||
      note.mood ||
      note.dayRating ||
      note.plannedCount > 0 ||
      note.unplannedCount > 0 ||
      note.attachmentCount > 0 ||
      note.lifecycleStatus === "reviewed"
  );
}

export function AllEndNotesTab({
  summaries,
  selectedDate,
  todayDate,
  onOpenDate,
}: {
  summaries: DailyNoteSummaryItem[];
  selectedDate: string;
  todayDate: string;
  onOpenDate: (date: string, targetTab?: "plan" | "eod") => void;
}) {
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(parseISO(selectedDate))
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<EndNoteDetailData | null>(null);
  const [emptyPreviewDate, setEmptyPreviewDate] = useState<string | null>(null);

  async function handleViewNote(localDate: string) {
    setEmptyPreviewDate(null);
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);

    const res = await getEndNoteDetailAction(localDate);
    setDetailLoading(false);

    if (!res.success || !res.data) {
      setDetailError(res.error ?? "Unable to load END Note details.");
      return;
    }

    setDetailData(res.data);
  }

  function handleViewEmptyPastDate(localDate: string) {
    setDetailData(null);
    setDetailError(null);
    setDetailLoading(false);
    setEmptyPreviewDate(localDate);
    setDetailOpen(true);
  }

  const noteByDate = useMemo(() => {
    const map = new Map<string, DailyNoteSummaryItem>();
    for (const item of summaries) {
      map.set(item.localDate, item);
    }
    return map;
  }, [summaries]);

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

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((item) => {
      if (!hasMeaningfulContent(item)) return false;
      if (moodFilter !== "all" && item.mood !== moodFilter) return false;
      if (fromDate && item.localDate < fromDate) return false;
      if (toDate && item.localDate > toDate) return false;
      if (q) {
        const haystack = [
          item.title,
          item.slogan,
          item.overallSummary,
          item.learningNote,
          item.localDate,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [summaries, searchQuery, moodFilter, fromDate, toDate]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || moodFilter !== "all" || fromDate || toDate
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
      {/* Left: Calendar Navigation */}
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
              Click any date to open or create its END Note.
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
                const isFuture = iso > todayDate;
                const isPast = iso < todayDate;
                const isSelected = iso === selectedDate;
                const note = noteByDate.get(iso);
                const hasNote = note ? hasMeaningfulContent(note) : false;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      if (hasNote) {
                        void handleViewNote(iso);
                      } else if (isFuture) {
                        toast.info(
                          `${format(day, "MMM d, yyyy")} is a future date. End of Day reflections unlock when the day arrives — you can plan tasks for it in Today's Plan.`
                        );
                      } else if (isPast) {
                        handleViewEmptyPastDate(iso);
                      } else {
                        onOpenDate(iso, "eod");
                      }
                    }}
                    title={
                      hasNote
                        ? `${iso} — View END Note`
                        : isFuture
                          ? `${iso} — Future date (not yet available for End of Day)`
                          : isPast
                            ? `${iso} — No note recorded (click to preview)`
                            : `${iso} — No note yet (click to create)`
                    }
                    className={cn(
                      "relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      !inMonth && "text-muted-foreground/40",
                      inMonth && "text-foreground hover:bg-muted",
                      isToday && !isSelected && "ring-1 ring-primary/50 font-semibold",
                      isSelected &&
                        "bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                    )}
                  >
                    <span>{format(day, "d")}</span>
                    <span
                      className={cn(
                        "mt-0.5 h-1.5 w-1.5 rounded-full",
                        hasNote
                          ? isSelected
                            ? "bg-primary-foreground"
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
                <span className="h-2 w-2 rounded-full bg-success" />
                Has END Note
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-muted-foreground/40" />
                Empty day
              </span>
            </div>
          </CardContent>
        </Card>
      </aside>

      {/* Right: Search, Filters & Note Cards */}
      <div className="space-y-4">
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search titles, summaries, or learnings..."
                  className="pl-9"
                />
              </div>

              <select
                aria-label="Filter by mood"
                value={moodFilter}
                onChange={(e) => setMoodFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All moods</option>
                {(
                  [
                    "energized",
                    "focused",
                    "calm",
                    "neutral",
                    "tired",
                    "stressed",
                    "low",
                  ] as DailyNoteMood[]
                ).map((m) => (
                  <option key={m} value={m} className="capitalize">
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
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
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setSearchQuery("");
                    setMoodFilter("all");
                    setFromDate("");
                    setToDate("");
                  }}
                  className="gap-1 text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {filteredNotes.length === 0 ? (
          <Card className="border-border/80 shadow-2xs">
            <CardContent className="p-8 text-center">
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "No END Notes match your filters"
                  : "No historical END Notes yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Try adjusting your search query, mood, or date range."
                  : "Write your first reflection in the End of Day tab or click any calendar date."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {filteredNotes.map((item) => (
              <Card
                key={item.id}
                className={cn(
                  "flex flex-col justify-between border-border/80 shadow-2xs transition-colors hover:border-primary/40",
                  item.localDate === selectedDate && "border-primary/60"
                )}
              >
                <CardHeader className="space-y-2 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                        {format(parseISO(item.localDate), "EEE, MMM d, yyyy")}
                      </p>
                      <CardTitle className="mt-0.5 text-base line-clamp-1">
                        {item.title || "Untitled day"}
                      </CardTitle>
                    </div>
                    <Badge
                      variant={
                        item.lifecycleStatus === "reviewed"
                          ? "default"
                          : "secondary"
                      }
                      className="shrink-0 text-[10px]"
                    >
                      {LIFECYCLE_LABEL[item.lifecycleStatus]}
                    </Badge>
                  </div>

                  {item.slogan && (
                    <p className="text-xs italic text-muted-foreground line-clamp-1">
                      &ldquo;{item.slogan}&rdquo;
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-3 pt-0">
                  <p className="text-xs leading-relaxed text-muted-foreground line-clamp-3">
                    {item.overallSummary ||
                      item.learningNote ||
                      "Activities logged without a written summary yet."}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {item.mood && (
                      <Badge variant="outline" className="capitalize">
                        {item.mood}
                      </Badge>
                    )}
                    {(() => {
                      const ratingOpt = getDayRatingOption(item.dayRating);
                      return ratingOpt ? (
                        <Badge variant="outline" className="gap-1">
                          <span>{ratingOpt.emoji}</span>
                          <span>{ratingOpt.label}</span>
                        </Badge>
                      ) : null;
                    })()}
                    <Badge variant="outline">
                      {item.completedCount}/{item.plannedCount} planned
                    </Badge>
                    {item.unplannedCount > 0 && (
                      <Badge variant="outline">
                        +{item.unplannedCount} unplanned
                      </Badge>
                    )}
                    {item.attachmentCount > 0 && (
                      <Badge variant="outline" className="gap-1">
                        <Paperclip className="h-3 w-3" />
                        {item.attachmentCount}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void handleViewNote(item.localDate)}
                      className="gap-1"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                    {item.lifecycleStatus !== "reviewed" && (
                      <>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => onOpenDate(item.localDate, "plan")}
                        >
                          Plan
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => onOpenDate(item.localDate, "eod")}
                          className="gap-1"
                        >
                          Edit
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {detailOpen && (
        <EndNoteDetailDialog
          open={detailOpen}
          loading={detailLoading}
          error={detailError}
          detail={detailData}
          emptyDate={emptyPreviewDate}
          onOpenChange={setDetailOpen}
        />
      )}
    </div>
  );
}
