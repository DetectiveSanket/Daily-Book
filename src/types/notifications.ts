export const DEFAULT_PRODUCTION_APP_URL =
  "https://daily-book-three.vercel.app";

export const NOTIFICATION_SLOT_KEYS = [
  "morning",
  "midday",
  "evening",
  "custom",
] as const;

export type NotificationSlotKey = (typeof NOTIFICATION_SLOT_KEYS)[number];

export type NotificationCadencePreset =
  | "essential_1"
  | "balanced_2"
  | "complete_3"
  | "custom_4";

export type NotificationActiveDaysMode = "daily" | "weekdays" | "custom";

export interface NotificationSlotConfig {
  enabled: boolean;
  /** 24-hour HH:mm in user's local timezone */
  time: string;
  label?: string;
}

export interface NotificationDeliveryLogEntry {
  id: string;
  slot: NotificationSlotKey;
  channel: "email" | "browser";
  status: "sent" | "skipped" | "failed";
  sentAt: string;
  localDate: string;
  subject: string;
  reason?: string;
}

export interface NotificationPreferences {
  emailEnabled: boolean;
  mobilePushEnabled: boolean;
  recipientEmail: string;
  appBaseUrl: string;
  cadencePreset: NotificationCadencePreset;
  activeDaysMode: NotificationActiveDaysMode;
  /** 0 = Sunday .. 6 = Saturday */
  customDays: number[];
  slots: Record<NotificationSlotKey, NotificationSlotConfig>;
  smartRules: {
    morningHighPriorityFocus: boolean;
    skipMiddayIfAllCompleted: boolean;
    skipEveningIfNoteReviewed: boolean;
    includeInboxCount: boolean;
    includeStreakStatus: boolean;
  };
  /** Future Phase 2 SMS readiness */
  smsPhonePlaceholder?: string;
  /** Tracks last YYYY-MM-DD sent per slot for idempotent cron deduplication */
  lastSentBySlot: Partial<Record<NotificationSlotKey, string>>;
  /** Tracks last YYYY-MM-DD mobile browser notification per slot */
  deliveryHistory: NotificationDeliveryLogEntry[];
  updatedAt?: string;
}

export interface DigestTaskItem {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  status: string;
  isFocus: boolean;
  scheduledDate: string;
  postponementCount: number;
  notes?: string;
}

export interface UserDailyDigestSnapshot {
  userId: string;
  displayName: string;
  email: string;
  timezone: string;
  localDate: string;
  formattedDate: string;
  slogan: string;
  highPriorityTasks: DigestTaskItem[];
  otherPendingTasks: DigestTaskItem[];
  completedTodayTasks: DigestTaskItem[];
  stalledCarryForwardCount: number;
  totalTodayCount: number;
  completedTodayCount: number;
  activePendingCount: number;
  completionRatePct: number;
  unprocessedInboxCount: number;
  endNoteStatus: "missing" | "draft" | "reviewed";
  endNoteTitle?: string;
  streakDays: number;
}

export interface BuiltNotificationMessage {
  slot: NotificationSlotKey;
  subject: string;
  preheader: string;
  html: string;
  text: string;
  pushTitle: string;
  pushBody: string;
  primaryUrl: string;
}

export type EmailProviderMode = "resend" | "webhook" | "none";

export interface NotificationSystemStatus {
  emailProvider: EmailProviderMode;
  fromAddress: string;
  cronSecretConfigured: boolean;
  serviceRoleConfigured: boolean;
  appBaseUrl: string;
}
