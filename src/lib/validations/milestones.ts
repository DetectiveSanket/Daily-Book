import { z } from "zod";

const isoDateOrEmptySchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Must be a valid YYYY-MM-DD date."
  );

export const milestonePrioritySchema = z.enum(["low", "medium", "high"]);

export const milestoneStatusSchema = z.enum([
  "not_started",
  "in_progress",
  "completed",
  "on_hold",
  "cancelled",
]);

const milestoneBaseFields = {
  title: z
    .string()
    .trim()
    .min(1, "Milestone title is required.")
    .max(160, "Title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(3000, "Description must be 3000 characters or fewer.")
    .optional()
    .default(""),
  priority: milestonePrioritySchema.default("medium"),
  status: milestoneStatusSchema.default("not_started"),
  domainId: z.string().uuid().nullable().optional().default(null),
  categoryId: z.string().uuid().nullable().optional().default(null),
  startDate: isoDateOrEmptySchema.optional().default(""),
  targetDate: isoDateOrEmptySchema.optional().default(""),
  progressNote: z
    .string()
    .trim()
    .max(5000, "Progress note must be 5000 characters or fewer.")
    .optional()
    .default(""),
};

function hasValidDateRange(data: {
  startDate?: string;
  targetDate?: string;
}): boolean {
  if (!data.startDate || !data.targetDate) return true;
  return data.targetDate >= data.startDate;
}

export const createMilestoneSchema = z
  .object(milestoneBaseFields)
  .refine(hasValidDateRange, {
    message: "Target date must be on or after the start date.",
    path: ["targetDate"],
  });

export const updateMilestoneSchema = z
  .object({
    id: z.string().uuid("Invalid milestone ID."),
    ...milestoneBaseFields,
  })
  .refine(hasValidDateRange, {
    message: "Target date must be on or after the start date.",
    path: ["targetDate"],
  });

export const linkTaskToMilestoneSchema = z.object({
  milestoneId: z.string().uuid("Invalid milestone ID."),
  taskId: z.string().uuid("Invalid task ID."),
});

export const createMilestoneObjectiveTaskSchema = z.object({
  milestoneId: z.string().uuid("Invalid milestone ID."),
  title: z
    .string()
    .trim()
    .min(1, "Objective title is required.")
    .max(160, "Objective title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .default(""),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be a valid YYYY-MM-DD date."),
});

export const updateMilestoneTaskStatusSchema = z.object({
  taskId: z.string().uuid("Invalid task ID."),
  status: z.enum([
    "pending",
    "in_progress",
    "completed",
    "postponed",
    "blocked",
    "cancelled",
  ]),
});

export const linkLearningItemToMilestoneSchema = z.object({
  milestoneId: z.string().uuid("Invalid milestone ID."),
  learningItemId: z.string().uuid("Invalid learning item ID."),
});

export const updateMilestoneLearningStatusSchema = z.object({
  learningItemId: z.string().uuid("Invalid learning item ID."),
  status: z.enum(["pending", "in_progress", "completed", "on_hold"]),
});

export type CreateMilestoneInput = z.input<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.input<typeof updateMilestoneSchema>;
export type LinkTaskToMilestoneInput = z.infer<typeof linkTaskToMilestoneSchema>;
export type CreateMilestoneObjectiveTaskInput = z.input<
  typeof createMilestoneObjectiveTaskSchema
>;
export type UpdateMilestoneTaskStatusInput = z.infer<
  typeof updateMilestoneTaskStatusSchema
>;
export type LinkLearningItemToMilestoneInput = z.infer<
  typeof linkLearningItemToMilestoneSchema
>;
export type UpdateMilestoneLearningStatusInput = z.infer<
  typeof updateMilestoneLearningStatusSchema
>;
