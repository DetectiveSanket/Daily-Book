"use client";

import Link from "next/link";
import {
  Bell,
  BellOff,
  CalendarCheck2,
  CheckSquare,
  Mail,
  MoonStar,
  Settings,
  Smartphone,
  Sun,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatTimeHm12h } from "@/lib/utils/notifications-client";
import {
  NOTIFICATION_SLOT_KEYS,
  type NotificationPreferences,
  type NotificationSlotKey,
} from "@/types/notifications";

const SLOT_META: Record<
  NotificationSlotKey,
  {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
  }
> = {
  morning: {
    title: "Morning High-Priority Plan",
    href: "/end-note?tab=plan",
    icon: Sun,
    iconClass: "text-amber-500",
  },
  midday: {
    title: "Mid-Day Status Update",
    href: "/tasks?tab=pending",
    icon: Zap,
    iconClass: "text-sky-500",
  },
  evening: {
    title: "Complete END Note",
    href: "/end-note?tab=eod",
    icon: MoonStar,
    iconClass: "text-violet-500",
  },
  custom: {
    title: "Focus Check-In",
    href: "/tasks?tab=pending",
    icon: CheckSquare,
    iconClass: "text-primary",
  },
};

export function HeaderNotificationsPopover({
  preferences,
  timezone,
}: {
  preferences?: NotificationPreferences;
  timezone: string;
}) {
  const enabledSlots = preferences
    ? NOTIFICATION_SLOT_KEYS.filter((k) => preferences.slots[k].enabled)
    : (["morning", "midday", "evening"] as NotificationSlotKey[]);

  const isAnyChannelActive = Boolean(
    preferences?.emailEnabled || preferences?.mobilePushEnabled
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Notifications & Daily Reminders"
        title="Notifications & Daily Schedule"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isAnyChannelActive ? (
          <Bell className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
        {isAnyChannelActive && enabledSlots.length > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-80 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-border/70">
          <div>
            <p className="text-xs font-semibold text-foreground">
              Daily Reminder Rhythm
            </p>
            <p className="text-[11px] text-muted-foreground">
              {enabledSlots.length} daily check-in
              {enabledSlots.length === 1 ? "" : "s"} &middot; {timezone}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {preferences?.emailEnabled && (
              <Badge
                variant="outline"
                className="h-5 gap-1 border-primary/35 bg-primary/10 px-1.5 text-[10px] text-primary"
              >
                <Mail className="h-2.5 w-2.5" />
                Email
              </Badge>
            )}
            {preferences?.mobilePushEnabled && (
              <Badge
                variant="outline"
                className="h-5 gap-1 border-emerald-500/35 bg-emerald-500/10 px-1.5 text-[10px] text-emerald-500"
              >
                <Smartphone className="h-2.5 w-2.5" />
                Mobile
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {enabledSlots.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">
              All daily reminder slots are currently paused.
            </p>
          ) : (
            enabledSlots.map((slotKey) => {
              const meta = SLOT_META[slotKey];
              const Icon = meta.icon;
              const timeStr = preferences
                ? formatTimeHm12h(preferences.slots[slotKey].time)
                : slotKey === "morning"
                  ? "10:00 AM"
                  : slotKey === "midday"
                    ? "5:00 PM"
                    : "9:00 PM";

              return (
                <Link
                  key={slotKey}
                  href={meta.href}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-xs transition-colors hover:border-primary/40 hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.iconClass}`} />
                    <span className="truncate font-medium text-foreground">
                      {preferences?.slots[slotKey].label || meta.title}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    {timeStr}
                  </span>
                </Link>
              );
            })
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-border/70 pt-2.5">
          <Link
            href="/end-note?tab=eod"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-primary" />
            END Note
          </Link>
          <Link
            href="/settings#notifications"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-primary/12 px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Settings className="h-3.5 w-3.5" />
            Schedule
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
