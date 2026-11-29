import { addDays, format, parseISO } from "date-fns";

/**
 * Returns the local calendar date (YYYY-MM-DD) for the given IANA timezone.
 * Falls back safely to 'Asia/Kolkata' if the provided timezone is invalid.
 */
export function getLocalDateInTimezone(
  timezone: string,
  date: Date = new Date()
): string {
  const safeTz = timezone?.trim() || "Asia/Kolkata";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: safeTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

/**
 * Validates that a string is a strict YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value: string | undefined | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = parseISO(value);
  return !Number.isNaN(parsed.getTime()) && format(parsed, "yyyy-MM-dd") === value;
}

/**
 * Adds (or subtracts) calendar days from a YYYY-MM-DD string.
 */
export function addDaysToIsoDate(dateStr: string, days: number): string {
  return format(addDays(parseISO(dateStr), days), "yyyy-MM-dd");
}
