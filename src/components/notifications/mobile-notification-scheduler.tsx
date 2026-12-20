"use client";

import { useEffect } from "react";
import {
  getLocalClockParts,
  isDayActiveForPreferences,
  parseTimeHmToMinutes,
} from "@/lib/utils/notifications-client";
import {
  NOTIFICATION_SLOT_KEYS,
  type NotificationPreferences,
  type NotificationSlotKey,
} from "@/types/notifications";

const LOCAL_STORAGE_KEY = "pgos_mobile_notif_delivered_v1";

function readDeliveredMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function writeDeliveredSlot(slot: NotificationSlotKey, localDate: string) {
  try {
    const current = readDeliveredMap();
    current[slot] = localDate;
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export async function triggerBrowserOrPwaNotification(params: {
  title: string;
  body: string;
  url: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon: "/app logo.jpeg",
          badge: "/app logo.jpeg",
          tag: params.tag ?? "pgos-reminder",
          data: { url: params.url },
        });
        return true;
      }
    }

    const notif = new Notification(params.title, {
      body: params.body,
      icon: "/app logo.jpeg",
      tag: params.tag ?? "pgos-reminder",
    });
    notif.onclick = () => {
      window.focus();
      window.location.href = params.url;
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

function buildMobileSlotPayload(
  slot: NotificationSlotKey,
  localDate: string
): { title: string; body: string; url: string } {
  if (slot === "morning") {
    return {
      title: "☀️ Morning Focus & High-Priority Tasks",
      body: "Review today's high-priority tasks, add new tasks, or set your daily plan.",
      url: `/end-note?date=${localDate}&tab=plan`,
    };
  }
  if (slot === "midday" || slot === "custom") {
    return {
      title: "⚡ Mid-Day Task Status Check",
      body: "Update your in-progress tasks, mark completed items, or move stalled work.",
      url: "/tasks?tab=pending",
    };
  }
  return {
    title: "🌙 Complete Your END Notes",
    body: "Complete your end notes before the day ends and prepare Tomorrow's Focus.",
    url: `/end-note?date=${localDate}&tab=eod`,
  };
}

export function MobileNotificationScheduler({
  preferences,
  timezone,
}: {
  preferences: NotificationPreferences;
  timezone: string;
}) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!preferences.mobilePushEnabled) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, [preferences.mobilePushEnabled]);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (!preferences.mobilePushEnabled) return;
    if (Notification.permission !== "granted") return;

    function evaluateAndNotify() {
      if (!preferences.mobilePushEnabled) return;
      if (Notification.permission !== "granted") return;

      const now = new Date();
      const clock = getLocalClockParts(now, timezone);
      if (!isDayActiveForPreferences(clock.dayOfWeek, preferences)) return;

      const delivered = readDeliveredMap();

      for (const slot of NOTIFICATION_SLOT_KEYS) {
        const cfg = preferences.slots[slot];
        if (!cfg.enabled) continue;
        if (delivered[slot] === clock.localDate) continue;

        const targetMin = parseTimeHmToMinutes(cfg.time);
        const elapsed = clock.minutesOfDay - targetMin;
        // Fire if within 90 minutes of scheduled time when device/app wakes
        if (elapsed >= 0 && elapsed <= 90) {
          const payload = buildMobileSlotPayload(slot, clock.localDate);
          writeDeliveredSlot(slot, clock.localDate);
          void triggerBrowserOrPwaNotification({
            ...payload,
            tag: `pgos-${slot}-${clock.localDate}`,
          });
        }
      }
    }

    evaluateAndNotify();
    const timer = window.setInterval(evaluateAndNotify, 45_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        evaluateAndNotify();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [preferences, timezone]);

  return null;
}
