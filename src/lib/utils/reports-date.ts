import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  getISOWeek,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { addDaysToIsoDate, isValidIsoDate } from "./date";
import type { ReportPeriodInfo, ReportType } from "@/types/reports";

/**
 * Resolves exact calendar period bounds, human-readable labels, and prev/next
 * navigation anchors for Daily, Weekly (Mon-Sun), and Monthly reports.
 */
export function resolveReportPeriod(
  typeInput: ReportType | string | undefined,
  anchorInput: string | undefined,
  todayDate: string
): ReportPeriodInfo {
  const type: ReportType =
    typeInput === "weekly" || typeInput === "monthly" ? typeInput : "daily";

  const safeAnchor = isValidIsoDate(anchorInput) ? anchorInput : todayDate;
  const anchorParsed = parseISO(safeAnchor);
  const todayParsed = parseISO(todayDate);

  if (type === "daily") {
    const from = safeAnchor;
    const to = safeAnchor;
    const prevAnchorDate = addDaysToIsoDate(safeAnchor, -1);
    const nextAnchorDate = addDaysToIsoDate(safeAnchor, 1);
    const isCurrentPeriod = safeAnchor === todayDate;
    const canGoNext = nextAnchorDate <= todayDate;

    return {
      type,
      anchorDate: safeAnchor,
      from,
      to,
      label: format(anchorParsed, "EEEE, MMM d, yyyy"),
      shortLabel: safeAnchor,
      fileSlug: `daily-report-${safeAnchor}`,
      prevAnchorDate,
      nextAnchorDate,
      canGoNext,
      isCurrentPeriod,
      totalDays: 1,
      elapsedDays: safeAnchor <= todayDate ? 1 : 0,
    };
  }

  if (type === "weekly") {
    const weekStart = startOfWeek(anchorParsed, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(anchorParsed, { weekStartsOn: 1 });
    const currentWeekStart = startOfWeek(todayParsed, { weekStartsOn: 1 });

    const from = format(weekStart, "yyyy-MM-dd");
    const to = format(weekEnd, "yyyy-MM-dd");
    const prevAnchorDate = format(addDays(weekStart, -7), "yyyy-MM-dd");
    const nextAnchorDate = format(addDays(weekStart, 7), "yyyy-MM-dd");
    const currentWeekFrom = format(currentWeekStart, "yyyy-MM-dd");
    const isoWeek = getISOWeek(weekStart);
    const weekYear = format(weekStart, "yyyy");

    const isCurrentPeriod = from === currentWeekFrom;
    const canGoNext = nextAnchorDate <= currentWeekFrom;
    const effectiveEnd = to < todayDate ? to : todayDate;
    const elapsedDays =
      effectiveEnd >= from
        ? differenceInCalendarDays(parseISO(effectiveEnd), weekStart) + 1
        : 0;

    return {
      type,
      anchorDate: from,
      from,
      to,
      label: `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")} (Week ${isoWeek})`,
      shortLabel: `${weekYear}-W${String(isoWeek).padStart(2, "0")}`,
      fileSlug: `weekly-report-${weekYear}-W${String(isoWeek).padStart(2, "0")}`,
      prevAnchorDate,
      nextAnchorDate,
      canGoNext,
      isCurrentPeriod,
      totalDays: 7,
      elapsedDays: Math.min(7, Math.max(0, elapsedDays)),
    };
  }

  // Monthly
  const monthStart = startOfMonth(anchorParsed);
  const monthEnd = endOfMonth(anchorParsed);
  const currentMonthStart = startOfMonth(todayParsed);

  const from = format(monthStart, "yyyy-MM-dd");
  const to = format(monthEnd, "yyyy-MM-dd");
  const prevAnchorDate = format(addMonths(monthStart, -1), "yyyy-MM-dd");
  const nextAnchorDate = format(addMonths(monthStart, 1), "yyyy-MM-dd");
  const currentMonthFrom = format(currentMonthStart, "yyyy-MM-dd");
  const totalDays = differenceInCalendarDays(monthEnd, monthStart) + 1;

  const isCurrentPeriod = from === currentMonthFrom;
  const canGoNext = nextAnchorDate <= currentMonthFrom;
  const effectiveEnd = to < todayDate ? to : todayDate;
  const elapsedDays =
    effectiveEnd >= from
      ? differenceInCalendarDays(parseISO(effectiveEnd), monthStart) + 1
      : 0;

  return {
    type,
    anchorDate: from,
    from,
    to,
    label: format(monthStart, "MMMM yyyy"),
    shortLabel: format(monthStart, "yyyy-MM"),
    fileSlug: `monthly-report-${format(monthStart, "yyyy-MM")}`,
    prevAnchorDate,
    nextAnchorDate,
    canGoNext,
    isCurrentPeriod,
    totalDays,
    elapsedDays: Math.min(totalDays, Math.max(0, elapsedDays)),
  };
}

export function enumerateReportDates(from: string, to: string): string[] {
  const start = parseISO(from);
  const end = parseISO(to);
  const days = Math.max(0, differenceInCalendarDays(end, start));
  const dates: string[] = [];
  for (let i = 0; i <= days; i++) {
    dates.push(format(addDays(start, i), "yyyy-MM-dd"));
  }
  return dates;
}
