"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquare,
  MoonStar,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { triggerBrowserOrPwaNotification } from "@/components/notifications/mobile-notification-scheduler";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  previewNotificationEmailAction,
  saveNotificationPreferencesAction,
  sendTestNotificationEmailAction,
} from "@/lib/actions/notifications";
import { cn } from "@/lib/utils";
import {
  applyCadencePresetToSlots,
  formatTimeHm12h,
} from "@/lib/utils/notifications-client";
import { formatTaskTimestamp } from "@/lib/utils/tasks-hub";
import type {
  BuiltNotificationMessage,
  NotificationActiveDaysMode,
  NotificationCadencePreset,
  NotificationPreferences,
  NotificationSlotKey,
  NotificationSystemStatus,
} from "@/types/notifications";

const CADENCE_OPTIONS: ReadonlyArray<{
  key: NotificationCadencePreset;
  badge: string;
  title: string;
  description: string;
  recommended?: boolean;
}> = [
  {
    key: "essential_1",
    badge: "1 / day",
    title: "Essential Morning",
    description: "10:00 AM High-Priority summary only. Zero afternoon/night noise.",
  },
  {
    key: "balanced_2",
    badge: "2 / day",
    title: "Morning + Night Bookends",
    description: "10:00 AM daily plan summary + 9:00 PM END Note reminder.",
  },
  {
    key: "complete_3",
    badge: "3 / day",
    title: "Full Daily Rhythm",
    description:
      "10:00 AM task summary + 5:00 PM meaningful update + 9:00 PM END Note.",
    recommended: true,
  },
  {
    key: "custom_4",
    badge: "Up to 4 / day",
    title: "Extended Sprint (+ Extra Check-In)",
    description:
      "Adds a 4th custom check-in (e.g. 2:00 PM) for high-intensity execution days.",
  },
];

const SLOT_DESCRIPTIONS: ReadonlyArray<{
  key: NotificationSlotKey;
  defaultTitle: string;
  purpose: string;
  redirectLabel: string;
  redirectPath: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}> = [
  {
    key: "morning",
    defaultTitle: "Morning High-Priority & Task Summary",
    purpose:
      "Highlights High-Priority & Top Focus tasks first, carried-forward items, pending count, and prompts you to add tasks if your board is empty.",
    redirectLabel: "/end-note?tab=plan & /tasks?tab=pending",
    redirectPath: "/end-note?tab=plan",
    icon: Sun,
    accentClass: "text-amber-500",
  },
  {
    key: "midday",
    defaultTitle: "Mid-Day Meaningful Progress Update",
    purpose:
      "Live completion % bar, coaching insight on remaining High-Priority work, wins completed so far, and stalled carry-forward alert.",
    redirectLabel: "/tasks?tab=pending",
    redirectPath: "/tasks?tab=pending",
    icon: Zap,
    accentClass: "text-sky-500",
  },
  {
    key: "evening",
    defaultTitle: "End-of-Day Note Reminder",
    purpose:
      '"Complete your end notes before the day ends" — shows END Note status, active streak protection, unfinished tasks to close/route, and reflection prompts.',
    redirectLabel: "/end-note?tab=eod",
    redirectPath: "/end-note?tab=eod",
    icon: MoonStar,
    accentClass: "text-violet-500",
  },
  {
    key: "custom",
    defaultTitle: "Optional Extra Check-In Slot",
    purpose:
      "Extra afternoon nudge on heavy workdays to update in-progress statuses or capture unplanned work.",
    redirectLabel: "/tasks?tab=pending",
    redirectPath: "/tasks?tab=pending",
    icon: BellRing,
    accentClass: "text-primary",
  },
];

const WEEKDAY_LABELS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

export function NotificationSettingsSection({
  initialPreferences,
  systemStatus,
  timezone,
}: {
  initialPreferences: NotificationPreferences;
  systemStatus: NotificationSystemStatus;
  timezone: string;
}) {
  const router = useRouter();
  const [prefs, setPrefs] =
    useState<NotificationPreferences>(initialPreferences);
  const [isSaving, startSaveTransition] = useTransition();
  const [previewLoadingSlot, setPreviewLoadingSlot] =
    useState<NotificationSlotKey | null>(null);
  const [sendingTestSlot, setSendingTestSlot] =
    useState<NotificationSlotKey | null>(null);
  const [previewMessage, setPreviewMessage] =
    useState<BuiltNotificationMessage | null>(null);
  const [previewViewMode, setPreviewViewMode] = useState<"html" | "text">(
    "html"
  );

  const [browserPermission, setBrowserPermission] = useState<string>(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      return Notification.permission;
    }
    return "unsupported";
  });

  const enabledSlotCount = (
    Object.keys(prefs.slots) as NotificationSlotKey[]
  ).filter((k) => prefs.slots[k].enabled).length;

  function handleSelectPreset(preset: NotificationCadencePreset) {
    setPrefs((prev) => ({
      ...prev,
      cadencePreset: preset,
      slots: applyCadencePresetToSlots(preset, prev.slots),
    }));
  }

  function handleSlotToggle(slotKey: NotificationSlotKey) {
    setPrefs((prev) => {
      const nextSlots = {
        ...prev.slots,
        [slotKey]: {
          ...prev.slots[slotKey],
          enabled: !prev.slots[slotKey].enabled,
        },
      };
      return {
        ...prev,
        slots: nextSlots,
      };
    });
  }

  function handleSlotTimeChange(slotKey: NotificationSlotKey, nextTime: string) {
    setPrefs((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotKey]: {
          ...prev.slots[slotKey],
          time: nextTime,
        },
      },
    }));
  }

  function handleToggleCustomDay(day: number) {
    setPrefs((prev) => {
      const exists = prev.customDays.includes(day);
      const nextDays = exists
        ? prev.customDays.filter((d) => d !== day)
        : [...prev.customDays, day];
      return {
        ...prev,
        customDays: nextDays.length > 0 ? nextDays : [day],
      };
    });
  }

  function handleSavePreferences(e?: React.FormEvent) {
    e?.preventDefault();
    startSaveTransition(async () => {
      const res = await saveNotificationPreferencesAction({
        emailEnabled: prefs.emailEnabled,
        mobilePushEnabled: prefs.mobilePushEnabled,
        recipientEmail: prefs.recipientEmail,
        appBaseUrl: prefs.appBaseUrl,
        cadencePreset: prefs.cadencePreset,
        activeDaysMode: prefs.activeDaysMode,
        customDays: prefs.customDays,
        slots: prefs.slots,
        smartRules: prefs.smartRules,
        smsPhonePlaceholder: prefs.smsPhonePlaceholder,
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to save notification preferences.");
        return;
      }

      setPrefs(res.data);
      toast.success("Notification schedule & preferences saved!");
      router.refresh();
    });
  }

  async function handlePreviewSlot(slot: NotificationSlotKey) {
    setPreviewLoadingSlot(slot);
    try {
      const res = await previewNotificationEmailAction(slot);
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to build email preview.");
        return;
      }
      setPreviewViewMode("html");
      setPreviewMessage(res.data.message);
    } finally {
      setPreviewLoadingSlot(null);
    }
  }

  async function handleSendTestEmail(slot: NotificationSlotKey) {
    setSendingTestSlot(slot);
    try {
      const res = await sendTestNotificationEmailAction(slot);
      if (res.data?.preferences) {
        setPrefs(res.data.preferences);
      }
      if (!res.success) {
        toast.error(res.error ?? "Test email could not be sent.");
        return;
      }
      toast.success(
        `Test email sent to ${res.data?.recipientEmail ?? prefs.recipientEmail}!`
      );
      router.refresh();
    } finally {
      setSendingTestSlot(null);
    }
  }

  async function handleEnableMobileNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error(
        "Browser notifications are not supported in this browser. On iOS, add this app to your Home Screen first."
      );
      return;
    }

    const permission = await Notification.requestPermission();
    setBrowserPermission(permission);

    if (permission !== "granted") {
      toast.error(
        "Notification permission was not granted. Please allow notifications in your browser site settings."
      );
      return;
    }

    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const nextMobileEnabled = true;
    setPrefs((prev) => ({ ...prev, mobilePushEnabled: nextMobileEnabled }));

    const res = await saveNotificationPreferencesAction({
      emailEnabled: prefs.emailEnabled,
      mobilePushEnabled: nextMobileEnabled,
      recipientEmail: prefs.recipientEmail,
      appBaseUrl: prefs.appBaseUrl,
      cadencePreset: prefs.cadencePreset,
      activeDaysMode: prefs.activeDaysMode,
      customDays: prefs.customDays,
      slots: prefs.slots,
      smartRules: prefs.smartRules,
      smsPhonePlaceholder: prefs.smsPhonePlaceholder,
    });

    if (res.success && res.data) {
      setPrefs(res.data);
      router.refresh();
    }

    await triggerBrowserOrPwaNotification({
      title: "🔔 Mobile Reminders Activated",
      body: "Morning, evening, and night reminders will open your Personal Growth OS directly.",
      url: "/home",
      tag: "pgos-welcome-test",
    });
    toast.success("Mobile / browser notifications enabled!");
  }

  async function handleSendTestMobilePush(slot: NotificationSlotKey) {
    if (browserPermission !== "granted") {
      await handleEnableMobileNotifications();
      return;
    }

    const title =
      slot === "morning"
        ? "☀️ 10:00 AM High-Priority Task Brief"
        : slot === "midday"
          ? "⚡ 5:00 PM Mid-Day Progress Check"
          : "🌙 9:00 PM Complete Your END Note";
    const body =
      slot === "morning"
        ? "Tap to open Today's Plan and review your High-Priority tasks."
        : slot === "midday"
          ? "Tap to update your task statuses and check your daily progress."
          : "Complete your end notes before the day ends.";
    const url =
      slot === "morning"
        ? "/end-note?tab=plan"
        : slot === "midday"
          ? "/tasks?tab=pending"
          : "/end-note?tab=eod";

    const ok = await triggerBrowserOrPwaNotification({
      title,
      body,
      url,
      tag: `pgos-test-${slot}`,
    });

    if (ok) {
      toast.success("Mobile notification sent! Tap it to test redirection.");
    } else {
      toast.error("Unable to display notification. Check browser permissions.");
    }
  }

  return (
    <section id="notifications" className="space-y-6 scroll-mt-20">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Notifications &amp; Daily Email Digest
            </h2>
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                prefs.emailEnabled
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-border text-muted-foreground"
              )}
            >
              {prefs.emailEnabled
                ? `${enabledSlotCount} Email${enabledSlotCount === 1 ? "" : "s"} / day`
                : "Emails Paused"}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                systemStatus.emailProvider !== "none"
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-warning/40 bg-warning/10 text-warning"
              )}
            >
              {systemStatus.emailProvider === "resend"
                ? "Resend Connected"
                : systemStatus.emailProvider === "webhook"
                  ? "Webhook Connected"
                  : "Provider Key Needed"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay consistent across morning planning, mid-day execution, and
            nightly END Note reflection — with smart anti-spam rules and direct
            redirections to{" "}
            <span className="font-medium text-foreground">
              {prefs.appBaseUrl}
            </span>
            .
          </p>
        </div>

        <Button
          type="button"
          onClick={() => handleSavePreferences()}
          disabled={isSaving}
          className="gap-1.5 shrink-0"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Schedule
        </Button>
      </div>

      <Card className="border-border/80 bg-surface">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-primary" />
            Daily Habit &amp; Reminder Engine
          </CardTitle>
          <CardDescription>
            All times run in your profile timezone (
            <span className="font-medium text-foreground">{timezone}</span>).
            Preview any email live with today&apos;s real tasks before enabling.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs defaultValue="email_schedule" className="space-y-5">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 bg-muted/60 p-1.5">
              <TabsTrigger value="email_schedule" className="gap-1.5 text-xs">
                <Mail className="h-3.5 w-3.5" />
                Email Schedule (10 AM · 5 PM · 9 PM)
              </TabsTrigger>
              <TabsTrigger value="mobile_sms" className="gap-1.5 text-xs">
                <Smartphone className="h-3.5 w-3.5" />
                Mobile Alerts &amp; SMS Roadmap
              </TabsTrigger>
              <TabsTrigger value="history_setup" className="gap-1.5 text-xs">
                <ShieldCheck className="h-3.5 w-3.5" />
                Delivery Log &amp; Cloud Setup
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: EMAIL SCHEDULE */}
            <TabsContent value="email_schedule" className="space-y-6">
              {/* Master Email & Redirect Config */}
              <div className="grid gap-4 rounded-xl border border-border/80 bg-background/60 p-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Daily Email Reminders
                  </Label>
                  <div className="pt-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={prefs.emailEnabled ? "default" : "outline"}
                      onClick={() =>
                        setPrefs((prev) => ({
                          ...prev,
                          emailEnabled: !prev.emailEnabled,
                        }))
                      }
                      className="w-full justify-center gap-1.5"
                    >
                      {prefs.emailEnabled ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Enabled ({enabledSlotCount} active/day)
                        </>
                      ) : (
                        <>
                          <Clock className="h-4 w-4" />
                          Paused (Click to Enable)
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="notif-email" className="text-xs font-semibold">
                    Recipient Email Address
                  </Label>
                  <Input
                    id="notif-email"
                    type="email"
                    value={prefs.recipientEmail}
                    onChange={(e) =>
                      setPrefs((prev) => ({
                        ...prev,
                        recipientEmail: e.target.value,
                      }))
                    }
                    placeholder="you@example.com"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="notif-app-url"
                    className="text-xs font-semibold"
                  >
                    App Redirect Base URL
                  </Label>
                  <Input
                    id="notif-app-url"
                    type="url"
                    value={prefs.appBaseUrl}
                    onChange={(e) =>
                      setPrefs((prev) => ({
                        ...prev,
                        appBaseUrl: e.target.value,
                      }))
                    }
                    placeholder="https://daily-book-three.vercel.app"
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              {/* How Many Notifications? Cadence Presets */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    1. Choose Daily Notification Frequency (1 to 4 per day)
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    3 touchpoints/day is optimal — enough structure without
                    inbox fatigue
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                  {CADENCE_OPTIONS.map((opt) => {
                    const selected = prefs.cadencePreset === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectPreset(opt.key)}
                        className={cn(
                          "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all",
                          selected
                            ? "border-primary bg-primary/8 ring-1 ring-primary"
                            : "border-border bg-background/50 hover:border-primary/40 hover:bg-muted/40"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 px-1.5 text-[10px]",
                              selected
                                ? "border-primary/40 bg-primary/15 text-primary"
                                : ""
                            )}
                          >
                            {opt.badge}
                          </Badge>
                          {opt.recommended && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary">
                              <Sparkles className="h-3 w-3" />
                              Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-foreground">
                          {opt.title}
                        </p>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slot Cards */}
              <div className="space-y-2.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  2. Customize Time Slots, Live Preview &amp; Instant Test
                </Label>

                <div className="grid gap-3 lg:grid-cols-2">
                  {SLOT_DESCRIPTIONS.map((slotMeta) => {
                    const cfg = prefs.slots[slotMeta.key];
                    const Icon = slotMeta.icon;
                    const isPreviewLoading =
                      previewLoadingSlot === slotMeta.key;
                    const isTestLoading = sendingTestSlot === slotMeta.key;
                    const lastSentDate = prefs.lastSentBySlot[slotMeta.key];

                    return (
                      <div
                        key={slotMeta.key}
                        className={cn(
                          "flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors",
                          cfg.enabled
                            ? "border-border bg-background/70"
                            : "border-border/60 bg-muted/25 opacity-80"
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card">
                                <Icon
                                  className={cn(
                                    "h-4 w-4",
                                    slotMeta.accentClass
                                  )}
                                />
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-foreground">
                                  {formatTimeHm12h(cfg.time)} &middot;{" "}
                                  {cfg.label || slotMeta.defaultTitle}
                                </p>
                                <p className="text-[11px] text-muted-foreground font-mono">
                                  Redirects to {slotMeta.redirectLabel}
                                </p>
                              </div>
                            </div>

                            <Button
                              type="button"
                              size="xs"
                              variant={cfg.enabled ? "default" : "outline"}
                              onClick={() => handleSlotToggle(slotMeta.key)}
                              className="gap-1"
                            >
                              {cfg.enabled ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  Active
                                </>
                              ) : (
                                "Off"
                              )}
                            </Button>
                          </div>

                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {slotMeta.purpose}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                          <div className="flex items-center gap-2">
                            <Label
                              htmlFor={`slot-time-${slotMeta.key}`}
                              className="text-[11px] text-muted-foreground"
                            >
                              Time:
                            </Label>
                            <Input
                              id={`slot-time-${slotMeta.key}`}
                              type="time"
                              value={cfg.time}
                              onChange={(e) =>
                                handleSlotTimeChange(
                                  slotMeta.key,
                                  e.target.value
                                )
                              }
                              className="h-7 w-[112px] px-2 text-xs font-mono"
                            />
                            {lastSentDate && (
                              <span className="text-[10px] text-success">
                                Sent {lastSentDate}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isPreviewLoading}
                              onClick={() =>
                                void handlePreviewSlot(slotMeta.key)
                              }
                              className="gap-1"
                            >
                              {isPreviewLoading ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Eye className="h-3 w-3" />
                              )}
                              Preview
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isTestLoading}
                              onClick={() =>
                                void handleSendTestEmail(slotMeta.key)
                              }
                              className="gap-1 border-primary/35 text-primary hover:bg-primary/10"
                            >
                              {isTestLoading ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Send className="h-3 w-3" />
                              )}
                              Send Test
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Separator />

              {/* Smart Rules & Active Days */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    3. Smart Anti-Spam &amp; Content Rules
                  </Label>

                  {(
                    [
                      {
                        key: "morningHighPriorityFocus",
                        title:
                          "Pin High-Priority & Top Focus tasks at the top of 10 AM email",
                        desc: "Separates urgent high-impact items from routine pending tasks.",
                      },
                      {
                        key: "skipEveningIfNoteReviewed",
                        title:
                          "Smart-skip 9 PM email if today's END Note is already Reviewed",
                        desc: "Never nags you at night when you have already completed your reflection.",
                      },
                      {
                        key: "skipMiddayIfAllCompleted",
                        title:
                          "Smart-skip 5 PM update if 100% of today's tasks are completed",
                        desc: "Keeps your afternoon quiet when you have already cleared your board.",
                      },
                      {
                        key: "includeInboxCount",
                        title: "Include unprocessed Inbox item count",
                        desc: "Reminds you when quick-captured ideas are waiting for triage.",
                      },
                      {
                        key: "includeStreakStatus",
                        title: "Show active reflection streak in 9 PM email",
                        desc: "Helps protect your consecutive daily reflection streak.",
                      },
                    ] as const
                  ).map((rule) => {
                    const checked = prefs.smartRules[rule.key];
                    return (
                      <label
                        key={rule.key}
                        className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setPrefs((prev) => ({
                              ...prev,
                              smartRules: {
                                ...prev.smartRules,
                                [rule.key]: e.target.checked,
                              },
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-input accent-teal-600"
                        />
                        <span className="space-y-0.5">
                          <span className="block text-xs font-medium text-foreground">
                            {rule.title}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {rule.desc}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    4. Active Delivery Days
                  </Label>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: "daily", label: "Every Day (7 days)" },
                        { key: "weekdays", label: "Weekdays (Mon–Fri)" },
                        { key: "custom", label: "Custom Days" },
                      ] as ReadonlyArray<{
                        key: NotificationActiveDaysMode;
                        label: string;
                      }>
                    ).map((mode) => (
                      <Button
                        key={mode.key}
                        type="button"
                        size="sm"
                        variant={
                          prefs.activeDaysMode === mode.key
                            ? "default"
                            : "outline"
                        }
                        onClick={() =>
                          setPrefs((prev) => ({
                            ...prev,
                            activeDaysMode: mode.key,
                          }))
                        }
                        className="text-xs"
                      >
                        {mode.label}
                      </Button>
                    ))}
                  </div>

                  {prefs.activeDaysMode === "custom" && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {WEEKDAY_LABELS.map((w) => {
                        const active = prefs.customDays.includes(w.day);
                        return (
                          <button
                            key={w.day}
                            type="button"
                            onClick={() => handleToggleCustomDay(w.day)}
                            className={cn(
                              "h-8 rounded-lg border px-3 text-xs font-medium transition-colors",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs text-muted-foreground leading-relaxed">
                    <p className="font-semibold text-foreground">
                      Why this 3-touchpoint representation works best:
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      <li>
                        <strong>10:00 AM</strong> surfaces High-Priority &amp;
                        carried-forward tasks so you don&apos;t start reactive.
                      </li>
                      <li>
                        <strong>5:00 PM</strong> gives a real completion % check
                        while you still have time to finish or route stalled
                        work.
                      </li>
                      <li>
                        <strong>9:00 PM</strong> closes your END Note and pins
                        Tomorrow&apos;s Top 3 Focus priorities.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: MOBILE ALERTS & SMS ROADMAP */}
            <TabsContent value="mobile_sms" className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-border/80 bg-background/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold">
                        <Smartphone className="h-4 w-4 text-primary" />
                        Mobile App (PWA) &amp; Browser Notifications
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Receive morning, evening, and night notifications on
                        your phone or laptop that open the exact task or END
                        Note screen on tap.
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[11px]",
                        prefs.mobilePushEnabled &&
                          browserPermission === "granted"
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {browserPermission === "granted" &&
                      prefs.mobilePushEnabled
                        ? "Active"
                        : browserPermission === "denied"
                          ? "Blocked in Browser"
                          : "Not Enabled"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleEnableMobileNotifications()}
                      className="gap-1.5"
                    >
                      <BellRing className="h-4 w-4" />
                      {prefs.mobilePushEnabled &&
                      browserPermission === "granted"
                        ? "Re-verify & Send Welcome Alert"
                        : "Enable Mobile / Browser Notifications"}
                    </Button>

                    {prefs.mobilePushEnabled && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPrefs((prev) => ({
                            ...prev,
                            mobilePushEnabled: false,
                          }))
                        }
                      >
                        Pause Mobile Alerts
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-border/60 pt-3">
                    <p className="text-xs font-medium text-foreground">
                      Test Mobile Deep-Link Redirections:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => void handleSendTestMobilePush("morning")}
                      >
                        Test Morning (Plan)
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => void handleSendTestMobilePush("midday")}
                      >
                        Test Evening (Tasks)
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => void handleSendTestMobilePush("evening")}
                      >
                        Test Night (END Note)
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
                    <p className="font-semibold text-foreground">
                      Install on your phone for 1-tap full-screen access:
                    </p>
                    <p>
                      &bull; <strong>Android (Chrome):</strong> Open{" "}
                      <code>{prefs.appBaseUrl}</code> &rarr; menu (&vellip;)
                      &rarr; <strong>Install app / Add to Home screen</strong>.
                    </p>
                    <p>
                      &bull; <strong>iPhone (Safari):</strong> Open{" "}
                      <code>{prefs.appBaseUrl}</code> &rarr;{" "}
                      <strong>Share</strong> &rarr;{" "}
                      <strong>Add to Home Screen</strong>. (Plus your Gmail app
                      will push every 10 AM / 5 PM / 9 PM email alert even when
                      the browser is closed!)
                    </p>
                  </div>
                </div>

                {/* Phase 2 SMS Readiness */}
                <div className="space-y-4 rounded-xl border border-dashed border-border bg-background/40 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold">
                        <MessageSquare className="h-4 w-4 text-amber-500" />
                        SMS / WhatsApp Reminders
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Email delivery is active first (Phase 1). Your schedule
                        engine is pre-structured so SMS (Twilio / MSG91 /
                        Fast2SMS) can plug right into the same 10 AM, 5 PM, and
                        9 PM triggers next.
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      Phase 2 Next
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="sms-phone-placeholder"
                      className="text-xs font-medium"
                    >
                      Mobile Number (Saved for Phase 2 SMS integration)
                    </Label>
                    <Input
                      id="sms-phone-placeholder"
                      type="tel"
                      value={prefs.smsPhonePlaceholder ?? ""}
                      onChange={(e) =>
                        setPrefs((prev) => ({
                          ...prev,
                          smsPhonePlaceholder: e.target.value,
                        }))
                      }
                      placeholder="+91 98XXXXXXXX"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: DELIVERY LOG & CLOUD SETUP */}
            <TabsContent value="history_setup" className="space-y-5">
              <div className="rounded-xl border border-border/80 bg-background/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Production Cloud Activation Checklist ({prefs.appBaseUrl})
                  </h3>
                  <a
                    href={prefs.appBaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Open Deployed App
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-border bg-card p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {systemStatus.emailProvider !== "none" ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-warning" />
                      )}
                      <span>1. Email API Key</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {systemStatus.emailProvider !== "none"
                        ? `Configured (${systemStatus.emailProvider} · ${systemStatus.fromAddress})`
                        : "Add RESEND_API_KEY in Vercel Environment Variables (free at resend.com)."}
                    </p>
                  </div>

                  <div className="rounded-lg border border-border bg-card p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {systemStatus.serviceRoleConfigured ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-warning" />
                      )}
                      <span>2. Server Cron Reader</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {systemStatus.serviceRoleConfigured
                        ? "SUPABASE_SERVICE_ROLE_KEY ready for background cron."
                        : "Add SUPABASE_SERVICE_ROLE_KEY in Vercel Env Vars for background cron reads."}
                    </p>
                  </div>

                  <div className="rounded-lg border border-border bg-card p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {systemStatus.cronSecretConfigured ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-warning" />
                      )}
                      <span>3. Cron Trigger Secret</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {systemStatus.cronSecretConfigured
                        ? "CRON_SECRET active on /api/cron/notifications."
                        : "Add CRON_SECRET in Vercel + GitHub Secrets (or cron-job.org) to trigger 3x/day."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Recent Delivery History */}
              <div className="space-y-2.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Recent Email &amp; Cron Delivery History
                </Label>

                {prefs.deliveryHistory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No email deliveries logged yet. Click{" "}
                    <strong>Preview</strong> or <strong>Send Test</strong> on
                    any slot in the Email Schedule tab to test immediately.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {prefs.deliveryHistory.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-5 px-1.5 text-[10px] uppercase",
                                item.status === "sent"
                                  ? "border-success/40 bg-success/10 text-success"
                                  : item.status === "skipped"
                                    ? "border-border bg-muted text-muted-foreground"
                                    : "border-destructive/40 bg-destructive/10 text-destructive"
                              )}
                            >
                              {item.status}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="h-5 px-1.5 text-[10px] capitalize"
                            >
                              {item.slot}
                            </Badge>
                            <span className="truncate font-medium text-foreground">
                              {item.subject}
                            </span>
                          </div>
                          {item.reason && (
                            <p className="text-[11px] text-muted-foreground">
                              {item.reason}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatTaskTimestamp(item.sentAt, timezone)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Live Email Preview Dialog */}
      <Dialog
        open={Boolean(previewMessage)}
        onOpenChange={(open) => {
          if (!open) setPreviewMessage(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base">
              Live Email Preview (Using Today&apos;s Real Workspace Data)
            </DialogTitle>
            <DialogDescription className="text-xs break-words">
              <strong>Subject:</strong> {previewMessage?.subject}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={previewViewMode === "html" ? "default" : "outline"}
                onClick={() => setPreviewViewMode("html")}
              >
                Rich HTML View
              </Button>
              <Button
                type="button"
                size="xs"
                variant={previewViewMode === "text" ? "default" : "outline"}
                onClick={() => setPreviewViewMode("text")}
              >
                Plain-Text Fallback
              </Button>
            </div>
            {previewMessage && (
              <a
                href={previewMessage.primaryUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Test Primary Redirect Link
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="min-h-[380px] flex-1 overflow-auto rounded-xl border border-border bg-slate-100">
            {previewMessage && previewViewMode === "html" ? (
              <iframe
                title="Email HTML Preview"
                srcDoc={previewMessage.html}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                className="h-[440px] w-full border-0 bg-white"
              />
            ) : (
              <pre className="whitespace-pre-wrap p-4 font-mono text-xs text-slate-800">
                {previewMessage?.text}
              </pre>
            )}
          </div>

          <DialogFooter className="gap-2">
            {previewMessage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={sendingTestSlot === previewMessage.slot}
                onClick={() => void handleSendTestEmail(previewMessage.slot)}
                className="gap-1.5"
              >
                {sendingTestSlot === previewMessage.slot ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Send Test to {prefs.recipientEmail}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => setPreviewMessage(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
