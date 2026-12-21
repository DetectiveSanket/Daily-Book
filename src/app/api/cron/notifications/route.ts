import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import {
  appendDeliveryHistoryEntry,
  buildUserDailyDigestSnapshot,
  dispatchNotificationEmail,
  extractUserStatusOverrides,
  getNotificationSystemStatus,
  resolveConfiguredAppBaseUrl,
} from "@/lib/services/notifications.service";
import {
  buildSlotNotificationMessage,
  evaluateDueNotificationSlots,
  evaluateSmartSkip,
  resolveNotificationPreferences,
} from "@/lib/utils/notifications";
import { notificationSlotKeySchema } from "@/lib/validations/notifications";
import {
  NOTIFICATION_SLOT_KEYS,
  type NotificationPreferences,
  type NotificationSlotKey,
} from "@/types/notifications";

function verifyCronSecret(request: NextRequest): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret || configuredSecret.length < 8) {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = request.headers.get("x-cron-secret")?.trim() ?? "";
  const provided = bearerToken || headerToken;

  if (!provided) return false;

  const expectedBuf = Buffer.from(configuredSecret, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, providedBuf);
}

async function handleCronDispatch(request: NextRequest) {
  const status = getNotificationSystemStatus();

  if (!status.cronSecretConfigured) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "CRON_SECRET is not configured on the server (minimum 8 characters).",
      },
      { status: 503 }
    );
  }

  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized cron request." },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL is missing on the server.",
      },
      { status: 503 }
    );
  }

  if (status.emailProvider === "none") {
    return NextResponse.json(
      {
        ok: false,
        error:
          "No email provider configured. Set RESEND_API_KEY or NOTIFICATION_WEBHOOK_URL.",
      },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  const rawSlot = url.searchParams.get("slot");
  let targetSlot: NotificationSlotKey | undefined;
  if (rawSlot) {
    const parsedSlot = notificationSlotKeySchema.safeParse(rawSlot);
    if (!parsedSlot.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid slot parameter. Expected morning, midday, evening, or custom.",
        },
        { status: 400 }
      );
    }
    targetSlot = parsedSlot.data;
  }

  const force = url.searchParams.get("force") === "true";

  const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const envAppUrl = resolveConfiguredAppBaseUrl();
  const now = new Date();

  let page = 1;
  const perPage = 100;
  let processedUsers = 0;
  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  while (true) {
    const { data: usersPage, error: listErr } =
      await adminSupabase.auth.admin.listUsers({
        page,
        perPage,
      });

    if (listErr) {
      return NextResponse.json(
        { ok: false, error: `Failed to list users: ${listErr.message}` },
        { status: 500 }
      );
    }

    const users = usersPage?.users ?? [];
    if (users.length === 0) break;

    const candidateKeys = targetSlot ? [targetSlot] : NOTIFICATION_SLOT_KEYS;
    const eligibleUsers: Array<{
      user: (typeof users)[number];
      prefs: NotificationPreferences;
      recipientEmail: string;
    }> = [];

    for (const user of users) {
      processedUsers += 1;
      const prefs = resolveNotificationPreferences(
        user.user_metadata?.notification_preferences,
        user.email ?? "",
        envAppUrl
      );
      const recipientEmail = (prefs.recipientEmail || user.email || "").trim();
      const hasEnabledCandidateSlot = candidateKeys.some(
        (key) => prefs.slots[key].enabled
      );

      if (
        !recipientEmail ||
        !recipientEmail.includes("@") ||
        (!force && (!prefs.emailEnabled || !hasEnabledCandidateSlot))
      ) {
        skippedCount += 1;
        continue;
      }

      eligibleUsers.push({ user, prefs, recipientEmail });
    }

    if (eligibleUsers.length === 0) {
      if (users.length < perPage) break;
      page += 1;
      continue;
    }

    // Fetch profiles batch only for users eligible for email delivery
    const userIds = eligibleUsers.map(({ user }) => user.id);
    const { data: profilesData } = await adminSupabase
      .from("profiles")
      .select("id, display_name, timezone")
      .in("id", userIds);

    const profileMap = new Map<
      string,
      { display_name: string | null; timezone: string | null }
    >();
    for (const p of (profilesData ?? []) as Array<{
      id: string;
      display_name: string | null;
      timezone: string | null;
    }>) {
      profileMap.set(p.id, p);
    }

    for (const entry of eligibleUsers) {
      const { user, recipientEmail } = entry;
      let { prefs } = entry;
      const profile = profileMap.get(user.id);
      const timezone =
        profile?.timezone?.trim() ||
        (typeof user.user_metadata?.timezone === "string"
          ? user.user_metadata.timezone.trim()
          : "") ||
        "Asia/Kolkata";

      const displayName =
        profile?.display_name?.trim() ||
        (typeof user.user_metadata?.display_name === "string"
          ? user.user_metadata.display_name.trim()
          : "") ||
        user.email?.split("@")[0] ||
        "Friend";

      const evaluation = evaluateDueNotificationSlots({
        prefs,
        now,
        timezone,
        targetSlot,
        force,
      });

      if (evaluation.dueSlots.length === 0) {
        skippedCount += 1;
        continue;
      }

      const snapshot = await buildUserDailyDigestSnapshot({
        supabase: adminSupabase,
        userId: user.id,
        displayName,
        email: recipientEmail,
        timezone,
        statusOverrides: extractUserStatusOverrides(user),
        now,
      });

      let metadataChanged = false;

      for (const slot of evaluation.dueSlots) {
        const smartSkip = force
          ? { skip: false }
          : evaluateSmartSkip(slot, snapshot, prefs);

        if (smartSkip.skip) {
          skippedCount += 1;
          prefs = {
            ...appendDeliveryHistoryEntry(prefs, {
              slot,
              channel: "email",
              status: "skipped",
              localDate: evaluation.localDate,
              subject: `Smart-skipped ${slot} reminder`,
              reason: smartSkip.reason,
            }),
            lastSentBySlot: {
              ...prefs.lastSentBySlot,
              [slot]: evaluation.localDate,
            },
          };
          metadataChanged = true;
          continue;
        }

        const message = buildSlotNotificationMessage(slot, snapshot, prefs);
        const delivery = await dispatchNotificationEmail({
          to: recipientEmail,
          subject: message.subject,
          html: message.html,
          text: message.text,
          slot,
          localDate: evaluation.localDate,
        });

        if (delivery.ok) {
          sentCount += 1;
          prefs = appendDeliveryHistoryEntry(prefs, {
            slot,
            channel: "email",
            status: "sent",
            localDate: evaluation.localDate,
            subject: message.subject,
          });
          metadataChanged = true;
        } else {
          failedCount += 1;
          prefs = appendDeliveryHistoryEntry(prefs, {
            slot,
            channel: "email",
            status: "failed",
            localDate: evaluation.localDate,
            subject: message.subject,
            reason: delivery.error,
          });
          metadataChanged = true;
        }
      }

      if (metadataChanged) {
        await adminSupabase.auth.admin.updateUserById(user.id, {
          user_metadata: {
            ...user.user_metadata,
            notification_preferences: prefs,
          },
        });
      }
    }

    if (users.length < perPage) break;
    page += 1;
  }

  return NextResponse.json({
    ok: true,
    timestamp: now.toISOString(),
    processedUsers,
    sentCount,
    skippedCount,
    failedCount,
  });
}

export async function GET(request: NextRequest) {
  return handleCronDispatch(request);
}

export async function POST(request: NextRequest) {
  return handleCronDispatch(request);
}
