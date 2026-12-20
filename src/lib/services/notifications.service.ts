import { cache } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getDayOfYear, parseISO, subDays, format } from "date-fns";
import { getSloganForDay } from "@/lib/constants/slogans";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  getLocalClockParts,
  normalizeAppBaseUrl,
  resolveNotificationPreferences,
} from "@/lib/utils/notifications";
import {
  isActiveDailyTaskStatus,
  parseTaskStatusOverrides,
  resolveOverriddenStatus,
  shouldAutoCarryForwardStatus,
  type TaskStatusOverrideMap,
} from "@/lib/utils/tasks-hub";
import type { ActivityPriority, ActivityStatus } from "@/types/end-note";
import {
  DEFAULT_PRODUCTION_APP_URL,
  type DigestTaskItem,
  type EmailProviderMode,
  type NotificationPreferences,
  type NotificationSlotKey,
  type NotificationSystemStatus,
  type UserDailyDigestSnapshot,
} from "@/types/notifications";

const DEFAULT_RESEND_FROM = "Personal Growth OS <onboarding@resend.dev>";

export function resolveConfiguredAppBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return normalizeAppBaseUrl(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return normalizeAppBaseUrl(
      `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    );
  }
  return DEFAULT_PRODUCTION_APP_URL;
}

export function getNotificationSystemStatus(): NotificationSystemStatus {
  const hasResend = Boolean(
    process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0
  );
  const hasWebhook = Boolean(
    process.env.NOTIFICATION_WEBHOOK_URL &&
      process.env.NOTIFICATION_WEBHOOK_URL.trim().length > 0
  );
  const emailProvider: EmailProviderMode = hasResend
    ? "resend"
    : hasWebhook
      ? "webhook"
      : "none";

  const fromAddress =
    process.env.NOTIFICATION_FROM_EMAIL?.trim() || DEFAULT_RESEND_FROM;

  return {
    emailProvider,
    fromAddress,
    cronSecretConfigured: Boolean(
      process.env.CRON_SECRET && process.env.CRON_SECRET.trim().length >= 8
    ),
    serviceRoleConfigured: Boolean(
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
        process.env.SUPABASE_SERVICE_ROLE_KEY.trim().length > 0
    ),
    appBaseUrl: resolveConfiguredAppBaseUrl(),
  };
}

interface LegacyUserSettingsReminderRow {
  daily_plan_reminder_enabled?: boolean;
  daily_plan_reminder_time?: string | null;
  eod_reflection_reminder_enabled?: boolean;
  eod_reflection_reminder_time?: string | null;
  browser_notifications_enabled?: boolean;
}

const fetchLegacyUserSettingsRowCached = cache(
  async (userId: string): Promise<LegacyUserSettingsReminderRow | null> => {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("user_settings")
        .select(
          "daily_plan_reminder_enabled, daily_plan_reminder_time, eod_reflection_reminder_enabled, eod_reflection_reminder_time, browser_notifications_enabled"
        )
        .eq("user_id", userId)
        .maybeSingle();

      return (data as LegacyUserSettingsReminderRow | null) ?? null;
    } catch {
      // Graceful fallback if user_settings table is unavailable
      return null;
    }
  }
);

export async function getUserNotificationPreferences(
  user: User
): Promise<NotificationPreferences> {
  const envAppUrl = resolveConfiguredAppBaseUrl();
  const rawMeta = user.user_metadata?.notification_preferences;
  const resolved = resolveNotificationPreferences(
    rawMeta,
    user.email ?? "",
    envAppUrl
  );

  // If user has never saved `notification_preferences` in metadata yet, check `public.user_settings`
  if (!rawMeta && isSupabaseConfigured()) {
    const row = await fetchLegacyUserSettingsRowCached(user.id);
    if (row) {
      if (typeof row.browser_notifications_enabled === "boolean") {
        resolved.mobilePushEnabled = row.browser_notifications_enabled;
      }
      if (
        typeof row.daily_plan_reminder_time === "string" &&
        row.daily_plan_reminder_time.length >= 5
      ) {
        resolved.slots.morning.time = row.daily_plan_reminder_time.slice(0, 5);
      }
      if (
        typeof row.eod_reflection_reminder_time === "string" &&
        row.eod_reflection_reminder_time.length >= 5
      ) {
        resolved.slots.evening.time = row.eod_reflection_reminder_time.slice(
          0,
          5
        );
      }
    }
  }

  return resolved;
}

interface RawDigestActivityRow {
  id: string;
  task_id: string | null;
  title: string;
  notes: string | null;
  scheduled_date: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  is_focus: boolean;
  completed_at: string | null;
  created_at: string;
}

interface RawDigestTaskMetaRow {
  id: string;
  postponement_count: number;
}

function computeStreakDays(
  activeDatesSet: Set<string>,
  todayDate: string
): number {
  let streak = 0;
  let cursor = parseISO(todayDate);

  // If today doesn't have activity yet, check starting from yesterday so active streak isn't lost mid-day
  const todayStr = format(cursor, "yyyy-MM-dd");
  if (!activeDatesSet.has(todayStr)) {
    cursor = subDays(cursor, 1);
  }

  for (let i = 0; i < 365; i += 1) {
    const dStr = format(cursor, "yyyy-MM-dd");
    if (activeDatesSet.has(dStr)) {
      streak += 1;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }

  return streak;
}

export async function buildUserDailyDigestSnapshot(params: {
  supabase: SupabaseClient;
  userId: string;
  displayName: string;
  email: string;
  timezone: string;
  statusOverrides?: TaskStatusOverrideMap;
  now?: Date;
}): Promise<UserDailyDigestSnapshot> {
  const {
    supabase,
    userId,
    displayName,
    email,
    timezone,
    statusOverrides = {},
    now = new Date(),
  } = params;

  const clock = getLocalClockParts(now, timezone);
  const localDate = clock.localDate;
  const lookbackDate = format(subDays(parseISO(localDate), 30), "yyyy-MM-dd");

  const [activitiesRes, tasksMetaRes, notesRes, inboxRes] = await Promise.all([
    supabase
      .from("daily_activities")
      .select(
        "id, task_id, title, notes, scheduled_date, priority, status, is_focus, completed_at, created_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .lte("scheduled_date", localDate)
      .gte("scheduled_date", lookbackDate)
      .order("scheduled_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(250),
    supabase
      .from("tasks")
      .select("id, postponement_count")
      .eq("user_id", userId)
      .is("archived_at", null)
      .gt("postponement_count", 0)
      .limit(200),
    supabase
      .from("daily_notes")
      .select("local_date, title, lifecycle_status")
      .eq("user_id", userId)
      .is("archived_at", null)
      .lte("local_date", localDate)
      .gte("local_date", lookbackDate)
      .order("local_date", { ascending: false })
      .limit(45),
    supabase
      .from("inbox_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "new")
      .is("archived_at", null),
  ]);

  const postponementByTaskId = new Map<string, number>();
  for (const row of (tasksMetaRes.data ?? []) as RawDigestTaskMetaRow[]) {
    postponementByTaskId.set(row.id, row.postponement_count ?? 0);
  }

  const rawActivities = (activitiesRes.data ?? []) as RawDigestActivityRow[];

  // Deduplicate by task_id keeping the latest scheduled_date entry so carried-forward chains aren't double-counted
  const seenTaskIds = new Set<string>();
  const relevantTodayOrCarryForward: Array<
    RawDigestActivityRow & { effectiveStatus: ActivityStatus }
  > = [];
  const activeDatesSet = new Set<string>();

  for (const row of rawActivities) {
    if (row.status === "completed") {
      activeDatesSet.add(row.scheduled_date);
    }

    if (row.task_id) {
      if (seenTaskIds.has(row.task_id)) continue;
      seenTaskIds.add(row.task_id);
    }

    const effectiveStatus = resolveOverriddenStatus(
      row.status,
      statusOverrides,
      row.id,
      row.task_id
    );

    if (row.scheduled_date === localDate) {
      relevantTodayOrCarryForward.push({ ...row, effectiveStatus });
    } else if (
      row.scheduled_date < localDate &&
      shouldAutoCarryForwardStatus(effectiveStatus)
    ) {
      // Unfinished task from a recent day that will carry forward into today
      relevantTodayOrCarryForward.push({ ...row, effectiveStatus });
    }
  }

  const notesRows = (notesRes.data ?? []) as Array<{
    local_date: string;
    title: string | null;
    lifecycle_status: "draft" | "reviewed";
  }>;

  let endNoteStatus: "missing" | "draft" | "reviewed" = "missing";
  let endNoteTitle: string | undefined;

  for (const n of notesRows) {
    if (n.lifecycle_status === "reviewed" || (n.title && n.title.trim())) {
      activeDatesSet.add(n.local_date);
    }
    if (n.local_date === localDate) {
      endNoteStatus = n.lifecycle_status === "reviewed" ? "reviewed" : "draft";
      endNoteTitle = n.title ?? undefined;
    }
  }

  const highPriorityTasks: DigestTaskItem[] = [];
  const otherPendingTasks: DigestTaskItem[] = [];
  const completedTodayTasks: DigestTaskItem[] = [];
  let stalledCarryForwardCount = 0;

  for (const row of relevantTodayOrCarryForward) {
    const postponementCount =
      (row.task_id ? postponementByTaskId.get(row.task_id) : 0) ??
      (row.scheduled_date < localDate ? 1 : 0);

    const item: DigestTaskItem = {
      id: row.id,
      title: row.title,
      priority: row.priority ?? "medium",
      status: row.effectiveStatus,
      isFocus: Boolean(row.is_focus),
      scheduledDate: row.scheduled_date,
      postponementCount,
      notes: row.notes ?? undefined,
    };

    if (
      row.effectiveStatus === "completed" &&
      row.scheduled_date === localDate
    ) {
      completedTodayTasks.push(item);
      continue;
    }

    if (isActiveDailyTaskStatus(row.effectiveStatus)) {
      if (postponementCount >= 2) {
        stalledCarryForwardCount += 1;
      }
      if (item.priority === "high" || item.isFocus) {
        highPriorityTasks.push(item);
      } else {
        otherPendingTasks.push(item);
      }
    }
  }

  // Sort high-priority tasks: Top Focus first, then carried-forward count
  highPriorityTasks.sort((a, b) => {
    if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
    return b.postponementCount - a.postponementCount;
  });

  const activePendingCount =
    highPriorityTasks.length + otherPendingTasks.length;
  const completedTodayCount = completedTodayTasks.length;
  const totalTodayCount = activePendingCount + completedTodayCount;
  const completionRatePct =
    totalTodayCount > 0
      ? Math.round((completedTodayCount / totalTodayCount) * 100)
      : 0;

  const slogan = getSloganForDay(getDayOfYear(parseISO(localDate)));
  const streakDays = computeStreakDays(activeDatesSet, localDate);

  return {
    userId,
    displayName,
    email,
    timezone,
    localDate,
    formattedDate: clock.formattedDate,
    slogan,
    highPriorityTasks,
    otherPendingTasks,
    completedTodayTasks,
    stalledCarryForwardCount,
    totalTodayCount,
    completedTodayCount,
    activePendingCount,
    completionRatePct,
    unprocessedInboxCount: inboxRes.count ?? 0,
    endNoteStatus,
    endNoteTitle,
    streakDays,
  };
}

export async function dispatchNotificationEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  slot: NotificationSlotKey;
  localDate: string;
}): Promise<{
  ok: boolean;
  provider: EmailProviderMode;
  messageId?: string;
  error?: string;
}> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL?.trim();
  const fromAddress =
    process.env.NOTIFICATION_FROM_EMAIL?.trim() || DEFAULT_RESEND_FROM;

  if (resendKey) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
          tags: [
            { name: "app", value: "personal_growth_os" },
            { name: "slot", value: params.slot },
          ],
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
        name?: string;
      };

      if (!response.ok) {
        return {
          ok: false,
          provider: "resend",
          error:
            payload.message ||
            `Resend API returned HTTP ${response.status}. Verify RESEND_API_KEY and NOTIFICATION_FROM_EMAIL.`,
        };
      }

      return {
        ok: true,
        provider: "resend",
        messageId: payload.id,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "resend",
        error:
          err instanceof Error
            ? err.message
            : "Network error contacting Resend API.",
      };
    }
  }

  if (webhookUrl) {
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: params.to,
          from: fromAddress,
          subject: params.subject,
          html: params.html,
          text: params.text,
          slot: params.slot,
          localDate: params.localDate,
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          provider: "webhook",
          error: `Notification webhook returned HTTP ${response.status}.`,
        };
      }

      return {
        ok: true,
        provider: "webhook",
      };
    } catch (err) {
      return {
        ok: false,
        provider: "webhook",
        error:
          err instanceof Error
            ? err.message
            : "Network error contacting notification webhook.",
      };
    }
  }

  return {
    ok: false,
    provider: "none",
    error:
      "Email provider is not configured yet. Add RESEND_API_KEY (free at resend.com) or NOTIFICATION_WEBHOOK_URL in your Vercel / .env.local environment variables.",
  };
}

export function appendDeliveryHistoryEntry(
  prefs: NotificationPreferences,
  entry: Omit<
    NotificationPreferences["deliveryHistory"][number],
    "id" | "sentAt"
  >
): NotificationPreferences {
  const nowIso = new Date().toISOString();
  const nextEntry = {
    ...entry,
    id: `${entry.slot}-${Date.now()}`,
    sentAt: nowIso,
  };

  return {
    ...prefs,
    lastSentBySlot:
      entry.status === "sent" && entry.channel === "email"
        ? {
            ...prefs.lastSentBySlot,
            [entry.slot]: entry.localDate,
          }
        : prefs.lastSentBySlot,
    deliveryHistory: [nextEntry, ...prefs.deliveryHistory].slice(0, 15),
    updatedAt: nowIso,
  };
}

export function extractUserStatusOverrides(user: User): TaskStatusOverrideMap {
  return parseTaskStatusOverrides(user.user_metadata?.task_status_overrides);
}
