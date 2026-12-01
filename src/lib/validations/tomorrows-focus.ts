import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const saveTomorrowIntentionSchema = z.object({
  targetDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
  intentionNote: z
    .string()
    .trim()
    .max(2000, "Intention note must be 2000 characters or fewer"),
});

export type SaveTomorrowIntentionInput = z.infer<
  typeof saveTomorrowIntentionSchema
>;

export const createTomorrowTaskSchema = z.object({
  targetDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Task title must be 200 characters or fewer"),
  notes: z
    .string()
    .trim()
    .max(2000, "Notes must be 2000 characters or fewer")
    .optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  isFocus: z.boolean().default(false),
});

export type CreateTomorrowTaskInput = z.input<typeof createTomorrowTaskSchema>;

export const assignExistingTaskSchema = z.object({
  taskId: z.string().uuid("Invalid task id"),
  targetDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
  isFocus: z.boolean().default(false),
});

export type AssignExistingTaskInput = z.input<typeof assignExistingTaskSchema>;

export const toggleFocusPrioritySchema = z.object({
  activityId: z.string().uuid("Invalid activity id"),
  isFocus: z.boolean(),
});

export const reorderFocusPrioritiesSchema = z.object({
  targetDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
  orderedIds: z.array(z.string().uuid()).min(1).max(50),
});

export const rescheduleActivityDateSchema = z.object({
  activityId: z.string().uuid("Invalid activity id"),
  newDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
});

export const carryForwardToTomorrowSchema = z.object({
  activityIds: z.array(z.string().uuid()).min(1, "Select at least one task"),
  targetDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
});
