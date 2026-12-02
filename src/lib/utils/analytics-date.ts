import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { addDaysToIsoDate, isValidIsoDate } from "./date";
import type {
  AnalyticsDatePreset,
  AnalyticsDateRange,
} from "@/types/analytics";

export const MAX_CUSTOM_RANGE_DAYS = 366;

export const ANALYTICS_PRESET_OPTIONS: Array<{
  value: AnalyticsDatePreset;
  label: string;
  shortLabel: string;
}> = [
  { value: "today", label: "Today", shortLabel: "Today" },
  { value: "7d", label: "Last 7 days", shortLabel: "7D" },
  { value: "30d", label: "Last 30 days", shortLabel: "30D" },
  { value: "90d", label: "Last 90 days", shortLabel: "90D" },
  { value: "year", label: "This year", shortLabel: "Year" },
  { value: "custom", label: "Custom range", shortLabel: "Custom" },
];

export function resolveAnalyticsDateRange(
  presetInput: AnalyticsDatePreset | string | undefined,
  todayDate: string,
  customFrom?: string,
  customTo?: string
): AnalyticsDateRange {
  const validPresets: AnalyticsDatePreset[] = [
    "today",
    "7d",
    "30d",
    "90d",
    "year",
    "custom",
  ];
  const preset: AnalyticsDatePreset = validPresets.includes(
    presetInput as AnalyticsDatePreset
  )
    ? (presetInput as AnalyticsDatePreset)
    : "30d";

  let from = addDaysToIsoDate(todayDate, -29);
  let to = todayDate;
  let label = "Last 30 days";

  switch (preset) {
    case "today": {
      from = todayDate;
      to = todayDate;
      label = "Today";
      break;
    }
    case "7d": {
      from = addDaysToIsoDate(todayDate, -6);
      to = todayDate;
      label = "Last 7 days";
      break;
    }
    case "30d": {
      from = addDaysToIsoDate(todayDate, -29);
      to = todayDate;
      label = "Last 30 days";
      break;
    }
    case "90d": {
      from = addDaysToIsoDate(todayDate, -89);
      to = todayDate;
      label = "Last 90 days";
      break;
    }
    case "year": {
      from = `${todayDate.slice(0, 4)}-01-01`;
      to = todayDate;
      label = `This year (${todayDate.slice(0, 4)})`;
      break;
    }
    case "custom": {
      if (
        isValidIsoDate(customFrom) &&
        isValidIsoDate(customTo) &&
        customFrom <= customTo
      ) {
        const span =
          differenceInCalendarDays(parseISO(customTo), parseISO(customFrom)) + 1;
        if (span <= MAX_CUSTOM_RANGE_DAYS) {
          from = customFrom;
          to = customTo;
        } else {
          to = customTo;
          from = addDaysToIsoDate(customTo, -(MAX_CUSTOM_RANGE_DAYS - 1));
        }
        label = `${formatShortDate(from)} – ${formatShortDate(to)}`;
      } else {
        from = addDaysToIsoDate(todayDate, -29);
        to = todayDate;
        label = "Last 30 days";
      }
      break;
    }
  }

  const totalDays =
    Math.max(
      1,
      differenceInCalendarDays(parseISO(to), parseISO(from)) + 1
    );
  const prevTo = addDaysToIsoDate(from, -1);
  const prevFrom = addDaysToIsoDate(prevTo, -(totalDays - 1));

  return {
    preset:
      preset === "custom" &&
      !(
        isValidIsoDate(customFrom) &&
        isValidIsoDate(customTo) &&
        customFrom <= customTo
      )
        ? "30d"
        : preset,
    from,
    to,
    prevFrom,
    prevTo,
    totalDays,
    label,
  };
}

export function enumerateDatesInRange(from: string, to: string): string[] {
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
    return [];
  }
  const count = differenceInCalendarDays(parseISO(to), parseISO(from)) + 1;
  const dates: string[] = [];
  for (let i = 0; i < count; i += 1) {
    dates.push(addDaysToIsoDate(from, i));
  }
  return dates;
}

export function formatShortDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "MMM d");
  } catch {
    return dateStr;
  }
}

/**
 * Extracts the local hour (0-23) for a UTC ISO timestamp in the given IANA timezone.
 * Returns null if the timestamp is invalid or missing.
 */
export function getLocalHourInTimezone(
  timezone: string,
  isoTimestamp: string | null | undefined
): number | null {
  if (!isoTimestamp) return null;
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return null;

  const safeTz = timezone?.trim() || "Asia/Kolkata";
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      hour: "numeric",
      hour12: false,
    }).format(date);
    const parsed = Number.parseInt(hourStr, 10);
    if (Number.isNaN(parsed)) return null;
    return parsed === 24 ? 0 : parsed;
  } catch {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(date);
    const parsed = Number.parseInt(hourStr, 10);
    if (Number.isNaN(parsed)) return null;
    return parsed === 24 ? 0 : parsed;
  }
}

export function classifyTimePeriod(
  hour: number
): "Morning" | "Afternoon" | "Evening" | "Night" {
  if (hour >= 5 && hour <= 11) return "Morning";
  if (hour >= 12 && hour <= 16) return "Afternoon";
  if (hour >= 17 && hour <= 20) return "Evening";
  return "Night";
}
