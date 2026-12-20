import { z } from "zod";

export const dailyNoteMoodSchema = z.enum([
  "energized",
  "focused",
  "calm",
  "neutral",
  "tired",
  "stressed",
  "low",
]);

export const dailyNoteLifecycleSchema = z.enum([
  "draft",
  "in_progress",
  "reviewed",
]);

export const activityKindSchema = z.enum(["planned", "unplanned"]);
export const activityPrioritySchema = z.enum(["low", "medium", "high"]);
export const activityStatusSchema = z.enum([
  "not_started",
  "pending",
  "in_progress",
  "on_hold",
  "completed",
  "postponed",
  "blocked",
  "cancelled",
]);

export const customNoteSectionSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().max(120),
  content: z.string().max(10000),
});

export const saveDailyNoteSchema = z.object({
  noteId: z.string().uuid(),
  title: z.string().max(180).optional(),
  slogan: z.string().max(240).optional(),
  overallSummary: z.string().max(10000).optional(),
  accomplishmentsNote: z.string().max(10000).optional(),
  pendingNote: z.string().max(10000).optional(),
  wentWellNote: z.string().max(10000).optional(),
  challengesNote: z.string().max(10000).optional(),
  learningNote: z.string().max(10000).optional(),
  unplannedNote: z.string().max(10000).optional(),
  tomorrowNote: z.string().max(10000).optional(),
  mood: dailyNoteMoodSchema.nullable().optional(),
  dayRating: z.number().int().min(1).max(5).nullable().optional(),
  lifecycleStatus: dailyNoteLifecycleSchema.optional(),
  customSections: z.array(customNoteSectionSchema).max(20).optional(),
});

export const createDailyActivitySchema = z.object({
  dailyNoteId: z.string().uuid(),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Scheduled date must be YYYY-MM-DD"),
  title: z
    .string()
    .trim()
    .min(1, "Activity title is required")
    .max(200, "Activity title must be 200 characters or fewer"),
  notes: z.string().max(2000).optional(),
  activityKind: activityKindSchema,
  priority: activityPrioritySchema.default("medium"),
  status: activityStatusSchema.default("pending"),
  isFocus: z.boolean().default(false),
});

export const updateDailyActivitySchema = z.object({
  activityId: z.string().uuid(),
  title: z
    .string()
    .trim()
    .min(1, "Activity title is required")
    .max(200, "Activity title must be 200 characters or fewer")
    .optional(),
  notes: z.string().max(2000).optional(),
  priority: activityPrioritySchema.optional(),
  status: activityStatusSchema.optional(),
  isFocus: z.boolean().optional(),
});

export const postponeActivitySchema = z.object({
  activityId: z.string().uuid(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Target date must be YYYY-MM-DD"),
  reason: z.string().trim().max(300).optional(),
  pinAsFocus: z.boolean().optional(),
});

export const getTaskHistorySchema = z
  .object({
    taskId: z.string().uuid().nullable().optional(),
    activityId: z.string().uuid().nullable().optional(),
  })
  .refine(
    (value) => Boolean(value.taskId || value.activityId),
    "Task ID or activity ID is required"
  );

export const recurrenceFrequencySchema = z.enum([
  "daily",
  "weekly",
  "monthly",
  "yearly",
]);

export const recurrenceEditScopeSchema = z.enum([
  "future_only",
  "entire_rule",
]);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const recurrenceRuleBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Recurring task title is required")
    .max(200, "Title must be 200 characters or fewer"),
  description: z.string().max(2000).optional(),
  priority: activityPrioritySchema.default("medium"),
  frequency: recurrenceFrequencySchema,
  intervalCount: z
    .number()
    .int()
    .min(1, "Interval must be at least 1")
    .max(365, "Interval must be 365 or fewer")
    .default(1),
  weekdays: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .nullable()
    .optional(),
  dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable().optional(),
});

export const createRecurrenceRuleSchema = recurrenceRuleBaseSchema.refine(
  (v) => !v.endDate || v.endDate >= v.startDate,
  {
    message: "End date must be on or after start date",
    path: ["endDate"],
  }
);

export const updateRecurrenceRuleSchema = recurrenceRuleBaseSchema
  .extend({
    ruleId: z.string().uuid(),
    editScope: recurrenceEditScopeSchema.default("future_only"),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const toggleRecurrenceRuleSchema = z.object({
  ruleId: z.string().uuid(),
  isActive: z.boolean(),
});

export const deleteRecurrenceRuleSchema = z.object({
  ruleId: z.string().uuid(),
});

export type SaveDailyNoteInput = z.infer<typeof saveDailyNoteSchema>;
export type CreateDailyActivityInput = z.infer<typeof createDailyActivitySchema>;
export type UpdateDailyActivityInput = z.infer<typeof updateDailyActivitySchema>;
export type PostponeActivityInput = z.infer<typeof postponeActivitySchema>;
export type GetTaskHistoryInput = z.infer<typeof getTaskHistorySchema>;
export type CreateRecurrenceRuleInput = z.infer<typeof createRecurrenceRuleSchema>;
export type UpdateRecurrenceRuleInput = z.infer<typeof updateRecurrenceRuleSchema>;
export type ToggleRecurrenceRuleInput = z.infer<typeof toggleRecurrenceRuleSchema>;
export type DeleteRecurrenceRuleInput = z.infer<typeof deleteRecurrenceRuleSchema>;
