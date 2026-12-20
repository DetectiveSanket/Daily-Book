import { z } from "zod";
import { NOTIFICATION_SLOT_KEYS } from "@/types/notifications";

const timeHmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const notificationSlotKeySchema = z.enum(NOTIFICATION_SLOT_KEYS);

export const notificationSlotConfigSchema = z.object({
  enabled: z.boolean(),
  time: z
    .string()
    .regex(timeHmRegex, "Time must be in 24-hour HH:MM format (e.g. 10:00)."),
  label: z.string().trim().max(60).optional(),
});

export const saveNotificationPreferencesSchema = z.object({
  emailEnabled: z.boolean(),
  mobilePushEnabled: z.boolean(),
  recipientEmail: z
    .string()
    .trim()
    .email("Please enter a valid recipient email address."),
  appBaseUrl: z
    .string()
    .trim()
    .url("App redirect URL must be a valid https:// or http:// URL.")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "App redirect URL must start with https:// or http://"
    ),
  cadencePreset: z.enum([
    "essential_1",
    "balanced_2",
    "complete_3",
    "custom_4",
  ]),
  activeDaysMode: z.enum(["daily", "weekdays", "custom"]),
  customDays: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .default([0, 1, 2, 3, 4, 5, 6]),
  slots: z.object({
    morning: notificationSlotConfigSchema,
    midday: notificationSlotConfigSchema,
    evening: notificationSlotConfigSchema,
    custom: notificationSlotConfigSchema,
  }),
  smartRules: z.object({
    morningHighPriorityFocus: z.boolean(),
    skipMiddayIfAllCompleted: z.boolean(),
    skipEveningIfNoteReviewed: z.boolean(),
    includeInboxCount: z.boolean(),
    includeStreakStatus: z.boolean(),
  }),
  smsPhonePlaceholder: z.string().trim().max(24).optional(),
});

export type SaveNotificationPreferencesInput = z.infer<
  typeof saveNotificationPreferencesSchema
>;
