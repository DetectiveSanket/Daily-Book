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
  "pending",
  "in_progress",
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
});

export type SaveDailyNoteInput = z.infer<typeof saveDailyNoteSchema>;
export type CreateDailyActivityInput = z.infer<typeof createDailyActivitySchema>;
export type UpdateDailyActivityInput = z.infer<typeof updateDailyActivitySchema>;
export type PostponeActivityInput = z.infer<typeof postponeActivitySchema>;
