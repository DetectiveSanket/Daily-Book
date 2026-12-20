"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/auth.service";
import {
  appendDeliveryHistoryEntry,
  buildUserDailyDigestSnapshot,
  dispatchNotificationEmail,
  extractUserStatusOverrides,
  getUserNotificationPreferences,
} from "@/lib/services/notifications.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { createClient } from "@/lib/supabase/server";
import {
  buildSlotNotificationMessage,
  normalizeAppBaseUrl,
} from "@/lib/utils/notifications";
import {
  notificationSlotKeySchema,
  saveNotificationPreferencesSchema,
  type SaveNotificationPreferencesInput,
} from "@/lib/validations/notifications";
import type {
  BuiltNotificationMessage,
  NotificationPreferences,
  NotificationSlotKey,
  UserDailyDigestSnapshot,
} from "@/types/notifications";

export interface NotificationActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

export async function saveNotificationPreferencesAction(
  input: SaveNotificationPreferencesInput
): Promise<NotificationActionResult<NotificationPreferences>> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured.",
    };
  }

  const parsed = saveNotificationPreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid notification preferences.",
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const existing = await getUserNotificationPreferences(user);
  const nowIso = new Date().toISOString();

  const updated: NotificationPreferences = {
    ...existing,
    emailEnabled: parsed.data.emailEnabled,
    mobilePushEnabled: parsed.data.mobilePushEnabled,
    recipientEmail: parsed.data.recipientEmail,
    appBaseUrl: normalizeAppBaseUrl(parsed.data.appBaseUrl),
    cadencePreset: parsed.data.cadencePreset,
    activeDaysMode: parsed.data.activeDaysMode,
    customDays:
      parsed.data.customDays.length > 0
        ? parsed.data.customDays
        : [0, 1, 2, 3, 4, 5, 6],
    slots: parsed.data.slots,
    smartRules: parsed.data.smartRules,
    smsPhonePlaceholder: parsed.data.smsPhonePlaceholder ?? "",
    updatedAt: nowIso,
  };

  const supabase = await createClient();

  const { error: authError } = await supabase.auth.updateUser({
    data: {
      notification_preferences: updated,
    },
  });

  if (authError) {
    return {
      success: false,
      error: authError.message,
    };
  }

  // Best-effort sync with relational `public.user_settings` columns (migration 000002)
  await supabase
    .from("user_settings")
    .upsert(
      {
        user_id: user.id,
        daily_plan_reminder_enabled:
          updated.emailEnabled && updated.slots.morning.enabled,
        daily_plan_reminder_time: `${updated.slots.morning.time}:00`,
        eod_reflection_reminder_enabled:
          updated.emailEnabled && updated.slots.evening.enabled,
        eod_reflection_reminder_time: `${updated.slots.evening.time}:00`,
        browser_notifications_enabled: updated.mobilePushEnabled,
      },
      { onConflict: "user_id" }
    )
    .then(() => undefined);

  revalidatePath("/settings");
  return {
    success: true,
    data: updated,
  };
}

export async function previewNotificationEmailAction(
  slot: NotificationSlotKey
): Promise<
  NotificationActionResult<{
    message: BuiltNotificationMessage;
    snapshot: UserDailyDigestSnapshot;
  }>
> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured.",
    };
  }

  const slotCheck = notificationSlotKeySchema.safeParse(slot);
  if (!slotCheck.success) {
    return {
      success: false,
      error: "Invalid notification slot.",
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      success: false,
      error: "Please sign in first.",
    };
  }

  const supabase = await createClient();
  const [profileSummary, prefs] = await Promise.all([
    resolveUserProfileContext(user),
    getUserNotificationPreferences(user),
  ]);

  const snapshot = await buildUserDailyDigestSnapshot({
    supabase,
    userId: user.id,
    displayName: profileSummary.displayName,
    email: prefs.recipientEmail || profileSummary.email,
    timezone: profileSummary.timezone,
    statusOverrides: extractUserStatusOverrides(user),
  });

  const message = buildSlotNotificationMessage(
    slotCheck.data,
    snapshot,
    prefs
  );

  return {
    success: true,
    data: { message, snapshot },
  };
}

export async function sendTestNotificationEmailAction(
  slot: NotificationSlotKey
): Promise<
  NotificationActionResult<{
    recipientEmail: string;
    subject: string;
    preferences: NotificationPreferences;
  }>
> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured.",
    };
  }

  const slotCheck = notificationSlotKeySchema.safeParse(slot);
  if (!slotCheck.success) {
    return {
      success: false,
      error: "Invalid notification slot.",
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const supabase = await createClient();
  const [profileSummary, prefs] = await Promise.all([
    resolveUserProfileContext(user),
    getUserNotificationPreferences(user),
  ]);

  const recipientEmail = (prefs.recipientEmail || profileSummary.email).trim();
  if (!recipientEmail || !recipientEmail.includes("@")) {
    return {
      success: false,
      error: "No valid recipient email address found on your account.",
    };
  }

  const snapshot = await buildUserDailyDigestSnapshot({
    supabase,
    userId: user.id,
    displayName: profileSummary.displayName,
    email: recipientEmail,
    timezone: profileSummary.timezone,
    statusOverrides: extractUserStatusOverrides(user),
  });

  const message = buildSlotNotificationMessage(
    slotCheck.data,
    snapshot,
    prefs
  );

  const delivery = await dispatchNotificationEmail({
    to: recipientEmail,
    subject: `[Test] ${message.subject}`,
    html: message.html,
    text: message.text,
    slot: slotCheck.data,
    localDate: snapshot.localDate,
  });

  // Record test delivery without blocking today's scheduled automatic run (`lastSentBySlot` untouched for test sends)
  const nowIso = new Date().toISOString();
  const nextPrefs: NotificationPreferences = {
    ...prefs,
    deliveryHistory: [
      {
        id: `test-${slotCheck.data}-${Date.now()}`,
        slot: slotCheck.data,
        channel: "email" as const,
        status: delivery.ok ? ("sent" as const) : ("failed" as const),
        sentAt: nowIso,
        localDate: snapshot.localDate,
        subject: `[Test] ${message.subject}`,
        reason: delivery.error,
      },
      ...prefs.deliveryHistory,
    ].slice(0, 15),
    updatedAt: nowIso,
  };

  // Avoid unused import lint by keeping appendDeliveryHistoryEntry for cron usage
  void appendDeliveryHistoryEntry;

  await supabase.auth.updateUser({
    data: {
      notification_preferences: nextPrefs,
    },
  });

  revalidatePath("/settings");

  if (!delivery.ok) {
    return {
      success: false,
      error: delivery.error ?? "Failed to send test email.",
      data: {
        recipientEmail,
        subject: message.subject,
        preferences: nextPrefs,
      },
    };
  }

  return {
    success: true,
    data: {
      recipientEmail,
      subject: message.subject,
      preferences: nextPrefs,
    },
  };
}
