import type { RecurrenceFrequency } from "@/types/end-note";

export interface RecurrenceScheduleShape {
  frequency: RecurrenceFrequency;
  intervalCount: number;
  weekdays: number[] | null;
  dayOfMonth: number | null;
  startDate: string;
  endDate: string | null;
}

const MS_PER_DAY = 86400000;

const WEEKDAY_SHORT_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseIsoParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  return { year: y, month: m, day: d };
}

function toUtcMs(dateStr: string): number {
  const { year, month, day } = parseIsoParts(dateStr);
  return Date.UTC(year, month - 1, day);
}

function formatUtcMs(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addCalendarDays(dateStr: string, days: number): string {
  return formatUtcMs(toUtcMs(dateStr) + days * MS_PER_DAY);
}

export function diffCalendarDays(laterDate: string, earlierDate: string): number {
  return Math.round((toUtcMs(laterDate) - toUtcMs(earlierDate)) / MS_PER_DAY);
}

/**
 * Returns 0 (Sunday) through 6 (Saturday) for a YYYY-MM-DD calendar date.
 */
export function getIsoWeekday(dateStr: string): number {
  return new Date(toUtcMs(dateStr)).getUTCDay();
}

function getMondayWeekStartMs(dateStr: string): number {
  const ms = toUtcMs(dateStr);
  const dow = new Date(ms).getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = (dow + 6) % 7;
  return ms - offsetFromMonday * MS_PER_DAY;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

/**
 * Pure, timezone-independent calendar check for whether a recurrence rule
 * should generate an occurrence on `dateStr` (YYYY-MM-DD).
 */
export function doesRuleMatchDate(
  rule: RecurrenceScheduleShape,
  dateStr: string
): boolean {
  if (dateStr < rule.startDate) return false;
  if (rule.endDate && dateStr > rule.endDate) return false;

  const interval = Math.max(1, Math.floor(rule.intervalCount || 1));
  const start = parseIsoParts(rule.startDate);
  const target = parseIsoParts(dateStr);

  switch (rule.frequency) {
    case "daily": {
      const diff = diffCalendarDays(dateStr, rule.startDate);
      return diff >= 0 && diff % interval === 0;
    }

    case "weekly": {
      const allowedWeekdays =
        rule.weekdays && rule.weekdays.length > 0
          ? rule.weekdays
          : [getIsoWeekday(rule.startDate)];
      const targetDow = getIsoWeekday(dateStr);
      if (!allowedWeekdays.includes(targetDow)) return false;

      const startWeekMs = getMondayWeekStartMs(rule.startDate);
      const targetWeekMs = getMondayWeekStartMs(dateStr);
      const weekDiff = Math.round((targetWeekMs - startWeekMs) / (7 * MS_PER_DAY));
      return weekDiff >= 0 && weekDiff % interval === 0;
    }

    case "monthly": {
      const monthsDiff =
        (target.year - start.year) * 12 + (target.month - start.month);
      if (monthsDiff < 0 || monthsDiff % interval !== 0) return false;

      const desiredDom = rule.dayOfMonth ?? start.day;
      const maxDom = getDaysInMonth(target.year, target.month);
      const effectiveDom = Math.min(desiredDom, maxDom);
      return target.day === effectiveDom;
    }

    case "yearly": {
      const yearsDiff = target.year - start.year;
      if (yearsDiff < 0 || yearsDiff % interval !== 0) return false;
      if (target.month !== start.month) return false;

      const desiredDom = rule.dayOfMonth ?? start.day;
      const maxDom = getDaysInMonth(target.year, target.month);
      const effectiveDom = Math.min(desiredDom, maxDom);
      return target.day === effectiveDom;
    }
  }
}

/**
 * Returns all matching YYYY-MM-DD dates in [fromDate, toDate] inclusive.
 */
export function getScheduledDatesInRange(
  rule: RecurrenceScheduleShape,
  fromDate: string,
  toDate: string
): string[] {
  const effectiveStart = fromDate > rule.startDate ? fromDate : rule.startDate;
  const effectiveEnd =
    rule.endDate && rule.endDate < toDate ? rule.endDate : toDate;

  if (effectiveStart > effectiveEnd) return [];

  const dates: string[] = [];
  let cursor = effectiveStart;
  while (cursor <= effectiveEnd) {
    if (doesRuleMatchDate(rule, cursor)) {
      dates.push(cursor);
    }
    cursor = addCalendarDays(cursor, 1);
  }
  return dates;
}

/**
 * Finds the next matching YYYY-MM-DD date >= `fromDate`, or null if none exists
 * before `endDate` (or within a 5-year horizon).
 */
export function getNextOccurrenceDate(
  rule: RecurrenceScheduleShape,
  fromDate: string
): string | null {
  const start = fromDate > rule.startDate ? fromDate : rule.startDate;
  const maxHorizon = addCalendarDays(start, 366 * 5);
  const effectiveEnd =
    rule.endDate && rule.endDate < maxHorizon ? rule.endDate : maxHorizon;

  if (start > effectiveEnd) return null;

  let cursor = start;
  while (cursor <= effectiveEnd) {
    if (doesRuleMatchDate(rule, cursor)) {
      return cursor;
    }
    cursor = addCalendarDays(cursor, 1);
  }
  return null;
}

/**
 * Builds a deterministic idempotency key for a rule + calendar date.
 */
export function buildRecurrenceOccurrenceKey(
  ruleId: string,
  dateStr: string
): string {
  return `rec:${ruleId}:${dateStr}`;
}

/**
 * Formats a concise human-readable summary of a recurrence schedule.
 */
export function formatRecurrenceSummary(rule: RecurrenceScheduleShape): string {
  const interval = Math.max(1, Math.floor(rule.intervalCount || 1));

  switch (rule.frequency) {
    case "daily":
      return interval === 1 ? "Every day" : `Every ${interval} days`;

    case "weekly": {
      const days = (rule.weekdays && rule.weekdays.length > 0
        ? [...rule.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
        : [getIsoWeekday(rule.startDate)]
      )
        .map((d) => WEEKDAY_SHORT_LABELS[d] ?? "")
        .filter(Boolean);
      const prefix = interval === 1 ? "Every week" : `Every ${interval} weeks`;
      return days.length > 0 ? `${prefix} on ${days.join(", ")}` : prefix;
    }

    case "monthly": {
      const dom = rule.dayOfMonth ?? parseIsoParts(rule.startDate).day;
      const prefix =
        interval === 1 ? "Every month" : `Every ${interval} months`;
      return `${prefix} on day ${dom}`;
    }

    case "yearly": {
      const { month, day } = parseIsoParts(rule.startDate);
      const monthName = new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(2026, month - 1, 1)));
      const prefix = interval === 1 ? "Every year" : `Every ${interval} years`;
      return `${prefix} on ${monthName} ${rule.dayOfMonth ?? day}`;
    }
  }
}
