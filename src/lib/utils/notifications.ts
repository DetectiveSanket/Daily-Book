import {
  DEFAULT_PRODUCTION_APP_URL,
  NOTIFICATION_SLOT_KEYS,
  type BuiltNotificationMessage,
  type DigestTaskItem,
  type NotificationActiveDaysMode,
  type NotificationCadencePreset,
  type NotificationDeliveryLogEntry,
  type NotificationPreferences,
  type NotificationSlotConfig,
  type NotificationSlotKey,
  type UserDailyDigestSnapshot,
} from "@/types/notifications";
import {
  applyCadencePresetToSlots,
  formatTimeHm12h,
  getLocalClockParts,
  isDayActiveForPreferences,
  parseTimeHmToMinutes,
  sanitizeInternalRedirectPath,
  TIME_HM_RE,
} from "@/lib/utils/notifications-client";

export {
  applyCadencePresetToSlots,
  formatTimeHm12h,
  getLocalClockParts,
  isDayActiveForPreferences,
  parseTimeHmToMinutes,
  sanitizeInternalRedirectPath,
};

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeAppBaseUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== "string") {
    return DEFAULT_PRODUCTION_APP_URL;
  }
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (
    (trimmed.startsWith("https://") || trimmed.startsWith("http://")) &&
    trimmed.length > 10
  ) {
    return trimmed;
  }
  return DEFAULT_PRODUCTION_APP_URL;
}

export function buildDefaultNotificationPreferences(
  fallbackEmail: string,
  envAppUrl?: string | null
): NotificationPreferences {
  return {
    emailEnabled: true,
    mobilePushEnabled: false,
    recipientEmail: fallbackEmail || "",
    appBaseUrl: normalizeAppBaseUrl(envAppUrl),
    cadencePreset: "complete_3",
    activeDaysMode: "daily",
    customDays: [0, 1, 2, 3, 4, 5, 6],
    slots: {
      morning: {
        enabled: true,
        time: "10:00",
        label: "Morning High-Priority & Task Brief",
      },
      midday: {
        enabled: true,
        time: "17:00",
        label: "Mid-Day Progress & Status Check",
      },
      evening: {
        enabled: true,
        time: "21:00",
        label: "End-of-Day Note Reminder",
      },
      custom: {
        enabled: false,
        time: "14:00",
        label: "Afternoon Focus Check-In",
      },
    },
    smartRules: {
      morningHighPriorityFocus: true,
      skipMiddayIfAllCompleted: false,
      skipEveningIfNoteReviewed: true,
      includeInboxCount: true,
      includeStreakStatus: true,
    },
    smsPhonePlaceholder: "",
    lastSentBySlot: {},
    deliveryHistory: [],
  };
}

function sanitizeSlotConfig(
  raw: unknown,
  fallback: NotificationSlotConfig
): NotificationSlotConfig {
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const time =
    typeof obj.time === "string" && TIME_HM_RE.test(obj.time.trim())
      ? obj.time.trim()
      : fallback.time;
  return {
    enabled:
      typeof obj.enabled === "boolean" ? obj.enabled : fallback.enabled,
    time,
    label:
      typeof obj.label === "string" && obj.label.trim().length > 0
        ? obj.label.trim().slice(0, 60)
        : fallback.label,
  };
}

export function resolveNotificationPreferences(
  raw: unknown,
  fallbackEmail: string,
  envAppUrl?: string | null
): NotificationPreferences {
  const defaults = buildDefaultNotificationPreferences(
    fallbackEmail,
    envAppUrl
  );
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaults;
  }

  const obj = raw as Record<string, unknown>;
  const rawSlots =
    obj.slots && typeof obj.slots === "object"
      ? (obj.slots as Record<string, unknown>)
      : {};
  const rawRules =
    obj.smartRules && typeof obj.smartRules === "object"
      ? (obj.smartRules as Record<string, unknown>)
      : {};

  const lastSentBySlot: Partial<Record<NotificationSlotKey, string>> = {};
  if (obj.lastSentBySlot && typeof obj.lastSentBySlot === "object") {
    const map = obj.lastSentBySlot as Record<string, unknown>;
    for (const key of NOTIFICATION_SLOT_KEYS) {
      const val = map[key];
      if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        lastSentBySlot[key] = val;
      }
    }
  }

  const deliveryHistory: NotificationDeliveryLogEntry[] = [];
  if (Array.isArray(obj.deliveryHistory)) {
    for (const entry of obj.deliveryHistory.slice(0, 15)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const slot = e.slot as NotificationSlotKey;
      if (!NOTIFICATION_SLOT_KEYS.includes(slot)) continue;
      if (
        e.status !== "sent" &&
        e.status !== "skipped" &&
        e.status !== "failed"
      ) {
        continue;
      }
      deliveryHistory.push({
        id: typeof e.id === "string" ? e.id : `log-${deliveryHistory.length}`,
        slot,
        channel: e.channel === "browser" ? "browser" : "email",
        status: e.status,
        sentAt:
          typeof e.sentAt === "string" ? e.sentAt : new Date().toISOString(),
        localDate: typeof e.localDate === "string" ? e.localDate : "",
        subject: typeof e.subject === "string" ? e.subject : "",
        reason: typeof e.reason === "string" ? e.reason : undefined,
      });
    }
  }

  const activeDaysMode: NotificationActiveDaysMode =
    obj.activeDaysMode === "weekdays" || obj.activeDaysMode === "custom"
      ? obj.activeDaysMode
      : "daily";

  const customDays = Array.isArray(obj.customDays)
    ? obj.customDays.filter(
        (d): d is number =>
          typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
      )
    : defaults.customDays;

  const cadencePreset: NotificationCadencePreset =
    obj.cadencePreset === "essential_1" ||
    obj.cadencePreset === "balanced_2" ||
    obj.cadencePreset === "custom_4"
      ? obj.cadencePreset
      : "complete_3";

  return {
    emailEnabled:
      typeof obj.emailEnabled === "boolean"
        ? obj.emailEnabled
        : defaults.emailEnabled,
    mobilePushEnabled:
      typeof obj.mobilePushEnabled === "boolean"
        ? obj.mobilePushEnabled
        : defaults.mobilePushEnabled,
    recipientEmail:
      typeof obj.recipientEmail === "string" &&
      obj.recipientEmail.trim().includes("@")
        ? obj.recipientEmail.trim()
        : defaults.recipientEmail,
    appBaseUrl:
      typeof obj.appBaseUrl === "string" && obj.appBaseUrl.trim().length > 0
        ? normalizeAppBaseUrl(obj.appBaseUrl)
        : defaults.appBaseUrl,
    cadencePreset,
    activeDaysMode,
    customDays: customDays.length > 0 ? customDays : defaults.customDays,
    slots: {
      morning: sanitizeSlotConfig(rawSlots.morning, defaults.slots.morning),
      midday: sanitizeSlotConfig(rawSlots.midday, defaults.slots.midday),
      evening: sanitizeSlotConfig(rawSlots.evening, defaults.slots.evening),
      custom: sanitizeSlotConfig(rawSlots.custom, defaults.slots.custom),
    },
    smartRules: {
      morningHighPriorityFocus:
        typeof rawRules.morningHighPriorityFocus === "boolean"
          ? rawRules.morningHighPriorityFocus
          : defaults.smartRules.morningHighPriorityFocus,
      skipMiddayIfAllCompleted:
        typeof rawRules.skipMiddayIfAllCompleted === "boolean"
          ? rawRules.skipMiddayIfAllCompleted
          : defaults.smartRules.skipMiddayIfAllCompleted,
      skipEveningIfNoteReviewed:
        typeof rawRules.skipEveningIfNoteReviewed === "boolean"
          ? rawRules.skipEveningIfNoteReviewed
          : defaults.smartRules.skipEveningIfNoteReviewed,
      includeInboxCount:
        typeof rawRules.includeInboxCount === "boolean"
          ? rawRules.includeInboxCount
          : defaults.smartRules.includeInboxCount,
      includeStreakStatus:
        typeof rawRules.includeStreakStatus === "boolean"
          ? rawRules.includeStreakStatus
          : defaults.smartRules.includeStreakStatus,
    },
    smsPhonePlaceholder:
      typeof obj.smsPhonePlaceholder === "string"
        ? obj.smsPhonePlaceholder
        : "",
    lastSentBySlot,
    deliveryHistory,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : undefined,
  };
}

export function evaluateDueNotificationSlots(params: {
  prefs: NotificationPreferences;
  now: Date;
  timezone: string;
  /** Catch-up window in minutes after scheduled slot time (default 150m = 2.5h) */
  windowMinutes?: number;
  targetSlot?: NotificationSlotKey;
  force?: boolean;
}): {
  localDate: string;
  minutesOfDay: number;
  dueSlots: NotificationSlotKey[];
  skippedReasons: Partial<Record<NotificationSlotKey, string>>;
} {
  const {
    prefs,
    now,
    timezone,
    windowMinutes = 150,
    targetSlot,
    force = false,
  } = params;

  const clock = getLocalClockParts(now, timezone);
  const dueSlots: NotificationSlotKey[] = [];
  const skippedReasons: Partial<Record<NotificationSlotKey, string>> = {};

  if (!prefs.emailEnabled && !force) {
    for (const key of NOTIFICATION_SLOT_KEYS) {
      skippedReasons[key] = "Email notifications are paused.";
    }
    return {
      localDate: clock.localDate,
      minutesOfDay: clock.minutesOfDay,
      dueSlots,
      skippedReasons,
    };
  }

  if (!force && !isDayActiveForPreferences(clock.dayOfWeek, prefs)) {
    for (const key of NOTIFICATION_SLOT_KEYS) {
      skippedReasons[key] = "Inactive day of week.";
    }
    return {
      localDate: clock.localDate,
      minutesOfDay: clock.minutesOfDay,
      dueSlots,
      skippedReasons,
    };
  }

  const candidateKeys = targetSlot ? [targetSlot] : NOTIFICATION_SLOT_KEYS;

  for (const key of candidateKeys) {
    const slotCfg = prefs.slots[key];
    if (!slotCfg.enabled && !force) {
      skippedReasons[key] = "Slot disabled.";
      continue;
    }

    if (!force && prefs.lastSentBySlot[key] === clock.localDate) {
      skippedReasons[key] = `Already delivered for ${clock.localDate}.`;
      continue;
    }

    if (!force && !targetSlot) {
      const scheduledMin = parseTimeHmToMinutes(slotCfg.time);
      const elapsed = clock.minutesOfDay - scheduledMin;
      if (elapsed < 0) {
        skippedReasons[key] = `Scheduled later today at ${slotCfg.time}.`;
        continue;
      }
      if (elapsed > windowMinutes) {
        skippedReasons[key] = `Outside delivery window for ${slotCfg.time}.`;
        continue;
      }
    }

    dueSlots.push(key);
  }

  return {
    localDate: clock.localDate,
    minutesOfDay: clock.minutesOfDay,
    dueSlots,
    skippedReasons,
  };
}

export function evaluateSmartSkip(
  slot: NotificationSlotKey,
  snapshot: UserDailyDigestSnapshot,
  prefs: NotificationPreferences
): { skip: boolean; reason?: string } {
  if (
    slot === "evening" &&
    prefs.smartRules.skipEveningIfNoteReviewed &&
    snapshot.endNoteStatus === "reviewed"
  ) {
    return {
      skip: true,
      reason: "Today's END Note is already completed and marked Reviewed.",
    };
  }

  if (
    slot === "midday" &&
    prefs.smartRules.skipMiddayIfAllCompleted &&
    snapshot.totalTodayCount > 0 &&
    snapshot.activePendingCount === 0
  ) {
    return {
      skip: true,
      reason: "All planned tasks for today are already completed.",
    };
  }

  return { skip: false };
}

function renderTaskRowHtml(item: DigestTaskItem): string {
  const priorityColors: Record<
    DigestTaskItem["priority"],
    { bg: string; border: string; text: string; label: string }
  > = {
    high: {
      bg: "#fef3c7",
      border: "#f59e0b",
      text: "#92400e",
      label: "HIGH",
    },
    medium: {
      bg: "#ccfbf1",
      border: "#14b8a6",
      text: "#115e59",
      label: "MEDIUM",
    },
    low: {
      bg: "#f1f5f9",
      border: "#cbd5e1",
      text: "#475569",
      label: "LOW",
    },
  };
  const p = priorityColors[item.priority];
  const statusLabel =
    item.status === "in_progress"
      ? "In Progress"
      : item.status === "blocked"
        ? "Pending Response"
        : item.status === "not_started"
          ? "Not Started"
          : "Pending";

  const focusPill = item.isFocus
    ? `<span style="display:inline-block;margin-right:6px;padding:2px 7px;border-radius:999px;background:#fef9c3;border:1px solid #eab308;color:#854d0e;font-size:10px;font-weight:700;letter-spacing:0.03em;">★ TOP FOCUS</span>`
    : "";

  const carriedPill =
    item.postponementCount > 0
      ? `<span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:999px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:10px;font-weight:600;">Carried ${item.postponementCount}&times;</span>`
      : "";

  const notesHtml = item.notes
    ? `<div style="margin-top:4px;color:#64748b;font-size:12px;line-height:1.45;">${escapeHtml(
        item.notes.slice(0, 140)
      )}</div>`
    : "";

  return `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">
        <div style="font-size:14px;font-weight:600;color:#0f172a;line-height:1.4;">
          ${focusPill}${escapeHtml(item.title)}
        </div>
        ${notesHtml}
        <div style="margin-top:6px;">
          <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${p.bg};border:1px solid ${p.border};color:${p.text};font-size:10px;font-weight:700;letter-spacing:0.04em;">${p.label}</span>
          <span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#f8fafc;border:1px solid #cbd5e1;color:#334155;font-size:10px;font-weight:600;">${statusLabel}</span>
          ${carriedPill}
        </div>
      </td>
    </tr>`;
}

function buildMiddayCoachingInsight(snapshot: UserDailyDigestSnapshot): string {
  if (snapshot.totalTodayCount === 0) {
    return "You haven't added today's tasks yet. Take 60 seconds now to log what you are working on so your progress and daily streak stay accurate.";
  }
  if (snapshot.activePendingCount === 0) {
    return `Outstanding execution — all ${snapshot.completedTodayCount} planned tasks for today are completed! Log any unplanned wins or start your END Note early.`;
  }
  if (snapshot.highPriorityTasks.length > 0) {
    return `You've completed ${snapshot.completedTodayCount} of ${snapshot.totalTodayCount} tasks (${snapshot.completionRatePct}%). Focus the next few hours on your ${snapshot.highPriorityTasks.length} remaining High-Priority / Top Focus task${snapshot.highPriorityTasks.length > 1 ? "s" : ""}, and move or park anything that won't fit today.`;
  }
  if (snapshot.stalledCarryForwardCount > 0) {
    return `${snapshot.stalledCarryForwardCount} task${snapshot.stalledCarryForwardCount > 1 ? "s have" : " has"} been carried forward multiple times. Consider routing stalled items to Learning, a Personal Milestone, or On Hold.`;
  }
  return `You're ${snapshot.completionRatePct}% through today's plan (${snapshot.completedTodayCount} done, ${snapshot.activePendingCount} remaining). Update statuses now so your evening wrap-up stays effortless.`;
}

export function buildSlotNotificationMessage(
  slot: NotificationSlotKey,
  snapshot: UserDailyDigestSnapshot,
  prefs: NotificationPreferences
): BuiltNotificationMessage {
  const baseUrl = normalizeAppBaseUrl(prefs.appBaseUrl);
  const planUrl = `${baseUrl}/end-note?date=${snapshot.localDate}&tab=plan`;
  const eodUrl = `${baseUrl}/end-note?date=${snapshot.localDate}&tab=eod`;
  const tasksUrl = `${baseUrl}/tasks?tab=pending`;
  const homeUrl = `${baseUrl}/home`;
  const inboxUrl = `${baseUrl}/inbox`;
  const focusUrl = `${baseUrl}/tomorrows-focus`;
  const settingsUrl = `${baseUrl}/settings#notifications`;

  const firstName = snapshot.displayName.split(/\s+/)[0] || "there";
  const highCount = snapshot.highPriorityTasks.length;
  const slotTime12 = formatTimeHm12h(prefs.slots[slot].time);

  let badgeLabel = `${slotTime12} · DAILY BRIEF`;
  let accentHex = "#0d9488"; // teal-600
  let subject = "";
  let preheader = "";
  let headline = "";
  let subtitle = "";
  let primaryCtaLabel = "";
  let primaryUrl = homeUrl;
  let secondaryLinksHtml = "";
  let bodySectionsHtml = "";
  let pushTitle = "";
  let pushBody = "";

  if (slot === "morning") {
    badgeLabel = `${slotTime12} · MORNING HIGH-PRIORITY BRIEF`;
    accentHex = "#0d9488";
    primaryUrl = snapshot.totalTodayCount === 0 ? planUrl : tasksUrl;
    primaryCtaLabel =
      snapshot.totalTodayCount === 0
        ? "Plan Today's Tasks Now →"
        : "Open Tasks & Update Status →";

    if (snapshot.totalTodayCount === 0) {
      subject = `☀️ ${slotTime12} Reminder: Add your top tasks for ${snapshot.formattedDate}`;
      preheader =
        "No tasks scheduled yet for today — set your Top 3 Focus priorities in 60 seconds.";
      headline = `Good morning, ${firstName}! Ready to set today's plan?`;
      subtitle =
        "You don't have any tasks scheduled for today yet. Add your top priorities now so your day starts with clear direction.";
      pushTitle = "☀️ Morning Plan Reminder";
      pushBody =
        "No tasks planned for today yet. Tap to add your High-Priority tasks.";
    } else if (highCount > 0) {
      subject = `☀️ ${slotTime12} Focus: ${highCount} High-Priority Task${highCount > 1 ? "s" : ""} Today (${snapshot.activePendingCount} active)`;
      preheader = `Top priority: ${snapshot.highPriorityTasks[0].title}`;
      headline = `Good morning, ${firstName} — ${highCount} High-Priority focus item${highCount > 1 ? "s" : ""} today`;
      subtitle = `You have ${snapshot.activePendingCount} active task${snapshot.activePendingCount === 1 ? "" : "s"} lined up for ${snapshot.formattedDate}. Start with your highest-leverage work first.`;
      pushTitle = `☀️ ${highCount} High-Priority Task${highCount > 1 ? "s" : ""} Today`;
      pushBody = `Top focus: ${snapshot.highPriorityTasks[0].title} (${snapshot.activePendingCount} active today).`;
    } else {
      subject = `☀️ ${slotTime12} Task Summary: ${snapshot.activePendingCount} Active Task${snapshot.activePendingCount === 1 ? "" : "s"} for ${snapshot.formattedDate}`;
      preheader =
        "Review today's pending tasks, add new priorities, or update task statuses.";
      headline = `Good morning, ${firstName} — here is today's task summary`;
      subtitle = `Review what's pending, promote your #1 priority to Top Focus, or add new tasks for ${snapshot.formattedDate}.`;
      pushTitle = `☀️ ${snapshot.activePendingCount} Tasks on Today's Plan`;
      pushBody =
        "Tap to review pending tasks, add priorities, or update statuses.";
    }

    const highSection =
      highCount > 0
        ? `
        <div style="margin-top:20px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#b45309;margin-bottom:8px;">
            🔥 High-Priority &amp; Top Focus (${highCount})
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #fde68a;border-radius:10px;background:#fffbeb;overflow:hidden;">
            ${snapshot.highPriorityTasks.slice(0, 6).map(renderTaskRowHtml).join("")}
          </table>
        </div>`
        : "";

    const otherList = snapshot.otherPendingTasks.slice(0, 6);
    const otherSection =
      otherList.length > 0
        ? `
        <div style="margin-top:18px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin-bottom:8px;">
            📋 Other Pending &amp; In-Progress Tasks (${snapshot.otherPendingTasks.length})
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;overflow:hidden;">
            ${otherList.map(renderTaskRowHtml).join("")}
          </table>
        </div>`
        : snapshot.totalTodayCount === 0
          ? `
        <div style="margin-top:18px;padding:16px;border-radius:10px;border:1px dashed #94a3b8;background:#f8fafc;text-align:center;">
          <div style="font-size:14px;font-weight:600;color:#0f172a;">Your daily board is clean</div>
          <div style="margin-top:4px;font-size:13px;color:#475569;">Tap below to add today's tasks or pull items from Tomorrow's Focus &amp; Inbox.</div>
        </div>`
          : "";

    const inboxBanner =
      prefs.smartRules.includeInboxCount && snapshot.unprocessedInboxCount > 0
        ? `
        <div style="margin-top:16px;padding:11px 14px;border-radius:10px;background:#f0fdfa;border:1px solid #99f6e4;font-size:13px;color:#115e59;">
          📥 <strong>${snapshot.unprocessedInboxCount} unprocessed item${snapshot.unprocessedInboxCount > 1 ? "s" : ""}</strong> waiting in your Inbox — <a href="${inboxUrl}" style="color:#0d9488;font-weight:600;text-decoration:underline;">triage into tasks or learning</a>.
        </div>`
        : "";

    bodySectionsHtml = `${highSection}${otherSection}${inboxBanner}`;
    secondaryLinksHtml = `
      <a href="${planUrl}" style="color:#0d9488;text-decoration:none;font-weight:600;margin:0 10px;">+ Add Today's Tasks</a>
      &middot;
      <a href="${tasksUrl}" style="color:#0d9488;text-decoration:none;font-weight:600;margin:0 10px;">Update Task Status</a>
      &middot;
      <a href="${homeUrl}" style="color:#0d9488;text-decoration:none;font-weight:600;margin:0 10px;">Open Dashboard</a>
    `;
  } else if (slot === "midday" || slot === "custom") {
    const isCustom = slot === "custom";
    badgeLabel = isCustom
      ? `${slotTime12} · ${ (prefs.slots.custom.label || "FOCUS CHECK-IN").toUpperCase() }`
      : `${slotTime12} · MID-DAY MEANINGFUL UPDATE`;
    accentHex = "#0284c7"; // sky-600
    primaryUrl = tasksUrl;
    primaryCtaLabel = "Update Task Statuses Now →";

    const insight = buildMiddayCoachingInsight(snapshot);
    subject = isCustom
      ? `🎯 ${slotTime12} Check-In: ${snapshot.completedTodayCount}/${snapshot.totalTodayCount} Done · ${snapshot.activePendingCount} Pending`
      : `⚡ ${slotTime12} Mid-Day Pulse: ${snapshot.completedTodayCount}/${snapshot.totalTodayCount} Completed (${snapshot.completionRatePct}%) · ${highCount} High-Priority Left`;
    preheader = insight;
    headline = isCustom
      ? `Afternoon Check-In, ${firstName}`
      : `Mid-Day Progress Pulse — ${snapshot.completionRatePct}% of today's plan complete`;
    subtitle = insight;
    pushTitle = isCustom
      ? `🎯 ${slotTime12} Task Check-In`
      : `⚡ Mid-Day Update: ${snapshot.completedTodayCount}/${snapshot.totalTodayCount} Done`;
    pushBody =
      highCount > 0
        ? `${highCount} High-Priority task${highCount > 1 ? "s" : ""} still pending. Tap to update statuses.`
        : `${snapshot.activePendingCount} active task${snapshot.activePendingCount === 1 ? "" : "s"} remaining today. Tap to update.`;

    const barWidth = Math.max(4, Math.min(100, snapshot.completionRatePct));
    const progressBarHtml = `
      <div style="margin-top:18px;padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">
          <span>TODAY'S EXECUTION PROGRESS (${snapshot.completedTodayCount} / ${snapshot.totalTodayCount})</span>
          <span style="color:#0284c7;"> · ${snapshot.completionRatePct}%</span>
        </div>
        <div style="width:100%;height:10px;border-radius:999px;background:#e2e8f0;overflow:hidden;">
          <div style="width:${barWidth}%;height:10px;border-radius:999px;background:#0284c7;"></div>
        </div>
      </div>`;

    const remainingCombined = [
      ...snapshot.highPriorityTasks,
      ...snapshot.otherPendingTasks,
    ].slice(0, 6);

    const remainingHtml =
      remainingCombined.length > 0
        ? `
        <div style="margin-top:18px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#0369a1;margin-bottom:8px;">
            🎯 Needs Status Update or Action Before Evening (${snapshot.activePendingCount})
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #bae6fd;border-radius:10px;background:#ffffff;overflow:hidden;">
            ${remainingCombined.map(renderTaskRowHtml).join("")}
          </table>
        </div>`
        : "";

    const winsHtml =
      snapshot.completedTodayTasks.length > 0
        ? `
        <div style="margin-top:16px;padding:12px 14px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;font-size:13px;color:#065f46;">
          ✅ <strong>Completed so far (${snapshot.completedTodayCount}):</strong> ${snapshot.completedTodayTasks
            .slice(0, 4)
            .map((t) => escapeHtml(t.title))
            .join(" · ")}
        </div>`
        : "";

    bodySectionsHtml = `${progressBarHtml}${remainingHtml}${winsHtml}`;
    secondaryLinksHtml = `
      <a href="${planUrl}" style="color:#0284c7;text-decoration:none;font-weight:600;margin:0 10px;">+ Add / Route Tasks</a>
      &middot;
      <a href="${eodUrl}" style="color:#0284c7;text-decoration:none;font-weight:600;margin:0 10px;">Log Unplanned Work</a>
      &middot;
      <a href="${homeUrl}" style="color:#0284c7;text-decoration:none;font-weight:600;margin:0 10px;">Open Dashboard</a>
    `;
  } else {
    // Evening 9:00 PM END Note reminder
    badgeLabel = `${slotTime12} · END-OF-DAY REFLECTION`;
    accentHex = "#7c3aed"; // violet-600
    primaryUrl = eodUrl;
    primaryCtaLabel = "Complete Your END Note Now →";

    subject = `🌙 ${slotTime12} Reminder: Complete your end notes before the day ends (${snapshot.formattedDate})`;
    preheader = `Wrap up ${snapshot.formattedDate}: ${snapshot.completedTodayCount} completed, ${snapshot.activePendingCount} pending to close or move to Tomorrow's Focus.`;
    headline = "Complete your end notes before the day ends";
    subtitle = `Take 3 quiet minutes to close out ${snapshot.formattedDate}, record what went well and what you learned, and set Tomorrow's Top 3 Focus priorities.`;
    pushTitle = "🌙 Complete Your END Notes";
    pushBody = `Complete your end notes before the day ends (${snapshot.completedTodayCount} done, ${snapshot.activePendingCount} pending).`;

    const noteStatusLabel =
      snapshot.endNoteStatus === "reviewed"
        ? "✅ Reviewed & Complete"
        : snapshot.endNoteStatus === "draft"
          ? "📝 Draft Started — Ready to Finish"
          : "⏳ Not Started Yet";

    const streakHtml =
      prefs.smartRules.includeStreakStatus && snapshot.streakDays > 0
        ? `<div style="margin-top:6px;font-size:12px;color:#6d28d9;font-weight:600;">🔥 Active streak: ${snapshot.streakDays} day${snapshot.streakDays > 1 ? "s" : ""} — complete tonight's note to keep your momentum alive!</div>`
        : "";

    const statusBannerHtml = `
      <div style="margin-top:18px;padding:14px 16px;border-radius:10px;background:#f5f3ff;border:1px solid #ddd6fe;">
        <div style="font-size:13px;color:#4c1d95;">
          <strong>Tonight's END Note Status:</strong> ${noteStatusLabel}
        </div>
        ${streakHtml}
      </div>`;

    const unfinishedList = [
      ...snapshot.highPriorityTasks,
      ...snapshot.otherPendingTasks,
    ].slice(0, 5);

    const unfinishedHtml =
      unfinishedList.length > 0
        ? `
        <div style="margin-top:18px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#5b21b6;margin-bottom:8px;">
            🔄 Unfinished Tasks to Mark Done or Route (${snapshot.activePendingCount})
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;overflow:hidden;">
            ${unfinishedList.map(renderTaskRowHtml).join("")}
          </table>
          <div style="margin-top:8px;font-size:12px;color:#64748b;">
            Tip: Pin your #1 priority to <strong>Tomorrow's Focus</strong>, or move multi-day items to <strong>Learning</strong>, a <strong>Milestone</strong>, or <strong>On Hold</strong> so tomorrow starts clean.
          </div>
        </div>`
        : "";

    const promptsHtml = `
      <div style="margin-top:18px;padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#334155;margin-bottom:8px;">
          ✍️ Tonight's Quick Reflection Prompts
        </div>
        <ul style="margin:0;padding-left:18px;color:#475569;font-size:13px;line-height:1.65;">
          <li>What were your biggest accomplishments or unplanned wins today?</li>
          <li>What challenged you or what key lesson did you learn today?</li>
          <li>Which 1–3 tasks deserve to be in <strong>Tomorrow's Focus</strong>?</li>
        </ul>
      </div>`;

    bodySectionsHtml = `${statusBannerHtml}${unfinishedHtml}${promptsHtml}`;
    secondaryLinksHtml = `
      <a href="${focusUrl}" style="color:#7c3aed;text-decoration:none;font-weight:600;margin:0 10px;">Prepare Tomorrow's Focus</a>
      &middot;
      <a href="${tasksUrl}" style="color:#7c3aed;text-decoration:none;font-weight:600;margin:0 10px;">Update Pending Tasks</a>
      &middot;
      <a href="${homeUrl}" style="color:#7c3aed;text-decoration:none;font-weight:600;margin:0 10px;">Open Dashboard</a>
    `;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${escapeHtml(preheader)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,0.04);">
          <!-- Top Brand Banner -->
          <tr>
            <td style="padding:22px 24px;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:#ffffff;">
              <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:${accentHex};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;">
                ${escapeHtml(badgeLabel)}
              </div>
              <div style="margin-top:12px;font-size:20px;font-weight:700;line-height:1.35;color:#ffffff;">
                ${escapeHtml(headline)}
              </div>
              <div style="margin-top:6px;font-size:13px;line-height:1.55;color:#cbd5e1;">
                ${escapeHtml(subtitle)}
              </div>
            </td>
          </tr>

          <!-- KPI Strip -->
          <tr>
            <td style="padding:14px 24px;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" width="25%" style="padding:4px;">
                    <div style="font-size:18px;font-weight:700;color:#b45309;">${highCount}</div>
                    <div style="font-size:11px;color:#64748b;">High Priority</div>
                  </td>
                  <td align="center" width="25%" style="padding:4px;border-left:1px solid #e2e8f0;">
                    <div style="font-size:18px;font-weight:700;color:#0f172a;">${snapshot.activePendingCount}</div>
                    <div style="font-size:11px;color:#64748b;">Active / Pending</div>
                  </td>
                  <td align="center" width="25%" style="padding:4px;border-left:1px solid #e2e8f0;">
                    <div style="font-size:18px;font-weight:700;color:#059669;">${snapshot.completedTodayCount}</div>
                    <div style="font-size:11px;color:#64748b;">Done Today</div>
                  </td>
                  <td align="center" width="25%" style="padding:4px;border-left:1px solid #e2e8f0;">
                    <div style="font-size:18px;font-weight:700;color:${accentHex};">${snapshot.completionRatePct}%</div>
                    <div style="font-size:11px;color:#64748b;">Completion</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:8px 24px 24px 24px;">
              ${bodySectionsHtml}

              <!-- Primary CTA Redirection Button -->
              <div style="margin-top:24px;text-align:center;">
                <a href="${primaryUrl}" style="display:inline-block;padding:13px 26px;border-radius:10px;background-color:${accentHex};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
                  ${escapeHtml(primaryCtaLabel)}
                </a>
              </div>

              <!-- Secondary Deep Links -->
              <div style="margin-top:16px;text-align:center;font-size:12px;color:#94a3b8;line-height:1.8;">
                ${secondaryLinksHtml}
              </div>
            </td>
          </tr>

          <!-- Daily Quote & Footer -->
          <tr>
            <td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
              <div style="font-size:12px;font-style:italic;color:#475569;">
                &ldquo;${escapeHtml(snapshot.slogan)}&rdquo;
              </div>
              <div style="margin-top:8px;font-size:11px;color:#94a3b8;">
                Personal Growth OS &middot; ${escapeHtml(snapshot.formattedDate)} (${escapeHtml(snapshot.timezone)})
                &middot; <a href="${settingsUrl}" style="color:#64748b;text-decoration:underline;">Notification Settings</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const allPendingLines = [
    ...snapshot.highPriorityTasks.map(
      (t) =>
        `  - [HIGH${t.isFocus ? " / TOP FOCUS" : ""}] ${t.title} (${t.status})`
    ),
    ...snapshot.otherPendingTasks.map(
      (t) => `  - [${t.priority.toUpperCase()}] ${t.title} (${t.status})`
    ),
  ];

  const text = [
    `${badgeLabel} — Personal Growth OS`,
    `${snapshot.formattedDate} (${snapshot.timezone})`,
    "",
    headline,
    subtitle,
    "",
    `Summary: ${highCount} High Priority | ${snapshot.activePendingCount} Active Pending | ${snapshot.completedTodayCount} Completed (${snapshot.completionRatePct}%)`,
    "",
    allPendingLines.length > 0
      ? `Active Tasks:\n${allPendingLines.join("\n")}`
      : "No active pending tasks scheduled for today yet.",
    "",
    `${primaryCtaLabel.replace(" →", "")}: ${primaryUrl}`,
    `Today's Plan: ${planUrl}`,
    `Tasks Hub: ${tasksUrl}`,
    `End-of-Day Note: ${eodUrl}`,
    `Settings: ${settingsUrl}`,
  ].join("\n");

  return {
    slot,
    subject,
    preheader,
    html,
    text,
    pushTitle,
    pushBody,
    primaryUrl,
  };
}
