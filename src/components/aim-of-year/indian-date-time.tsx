"use client";

import { useSyncExternalStore } from "react";
import { Calendar } from "lucide-react";

let currentTimeLabel = "";
const listeners = new Set<() => void>();
let intervalId: ReturnType<typeof setInterval> | null = null;

function formatIndianTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (typeof window !== "undefined" && intervalId === null) {
    currentTimeLabel = formatIndianTime(new Date());
    intervalId = setInterval(() => {
      currentTimeLabel = formatIndianTime(new Date());
      listeners.forEach((fn) => fn());
    }, 15_000);
  }
  return () => {
    listeners.delete(callback);
    if (listeners.size === 0 && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}

function getSnapshot(): string {
  if (!currentTimeLabel && typeof window !== "undefined") {
    currentTimeLabel = formatIndianTime(new Date());
  }
  return currentTimeLabel;
}

function getServerSnapshot(): string {
  return "";
}

export function IndianDateTime({
  initialDateLabel,
}: {
  initialDateLabel: string;
}) {
  const timeLabel = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
      <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
      <span>{initialDateLabel}</span>
      {timeLabel && (
        <>
          <span className="text-muted-foreground">&middot;</span>
          <span className="text-primary font-semibold">{timeLabel} IST</span>
        </>
      )}
    </span>
  );
}
