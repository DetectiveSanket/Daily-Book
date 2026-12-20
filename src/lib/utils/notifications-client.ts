import type {
  NotificationCadencePreset,
  NotificationPreferences,
  NotificationSlotConfig,
  NotificationSlotKey,
} from "@/types/notifications";

export const TIME_HM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function sanitizeInternalRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/home"
): string {
  if (!rawNext || typeof rawNext !== "string") return fallback;
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }
  return trimmed;
}

export function parseTimeHmToMinutes(hm: string): number {
  const match = TIME_HM_RE.exec(hm.trim());
  if (!match) return 600; // default 10:00
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTimeHm12h(hm: string): string {
  const mins = parseTimeHmToMinutes(hm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function applyCadencePresetToSlots(
  preset: NotificationCadencePreset,
  currentSlots: Record<NotificationSlotKey, NotificationSlotConfig>
): Record<NotificationSlotKey, NotificationSlotConfig> {
  if (preset === "essential_1") {
    return {
      morning: { ...currentSlots.morning, enabled: true },
      midday: { ...currentSlots.midday, enabled: false },
      evening: { ...currentSlots.evening, enabled: false },
      custom: { ...currentSlots.custom, enabled: false },
    };
  }
  if (preset === "balanced_2") {
    return {
      morning: { ...currentSlots.morning, enabled: true },
      midday: { ...currentSlots.midday, enabled: false },
      evening: { ...currentSlots.evening, enabled: true },
      custom: { ...currentSlots.custom, enabled: false },
    };
  }
  if (preset === "complete_3") {
    return {
      morning: { ...currentSlots.morning, enabled: true },
      midday: { ...currentSlots.midday, enabled: true },
      evening: { ...currentSlots.evening, enabled: true },
      custom: { ...currentSlots.custom, enabled: false },
    };
  }
  return {
    morning: { ...currentSlots.morning, enabled: true },
    midday: { ...currentSlots.midday, enabled: true },
    evening: { ...currentSlots.evening, enabled: true },
    custom: { ...currentSlots.custom, enabled: true },
  };
}

export function getLocalClockParts(
  now: Date,
  timezone: string
): {
  localDate: string;
  hour: number;
  minute: number;
  minutesOfDay: number;
  dayOfWeek: number;
  formattedDate: string;
} {
  let effectiveTz = timezone || "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: effectiveTz }).format(now);
  } catch {
    effectiveTz = "Asia/Kolkata";
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: effectiveTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const lookup: Record<string, string> = {};
  for (const p of parts) {
    lookup[p.type] = p.value;
  }

  const year = lookup.year ?? "2026";
  const month = lookup.month ?? "01";
  const day = lookup.day ?? "01";
  const hour = Number(lookup.hour ?? "0");
  const minute = Number(lookup.minute ?? "0");
  const dayOfWeek = WEEKDAY_MAP[lookup.weekday ?? "Mon"] ?? 1;

  const formattedDate = new Intl.DateTimeFormat("en-US", {
    timeZone: effectiveTz,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);

  return {
    localDate: `${year}-${month}-${day}`,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
    dayOfWeek,
    formattedDate,
  };
}

export function isDayActiveForPreferences(
  dayOfWeek: number,
  prefs: Pick<NotificationPreferences, "activeDaysMode" | "customDays">
): boolean {
  if (prefs.activeDaysMode === "daily") return true;
  if (prefs.activeDaysMode === "weekdays") {
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }
  return prefs.customDays.includes(dayOfWeek);
}
