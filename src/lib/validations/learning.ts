import { z } from "zod";

const isoDateOrEmptySchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Must be a valid YYYY-MM-DD date."
  );

export const learningPrioritySchema = z.enum(["low", "medium", "high"]);
export const learningStatusSchema = z.enum([
  "pending",
  "in_progress",
  "completed",
  "on_hold",
]);
export const learningReferenceTypeSchema = z.enum([
  "article",
  "documentation",
  "video",
  "book",
  "course",
  "other",
]);

export const createDomainSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Domain name is required.")
    .max(80, "Domain name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export const updateDomainSchema = z.object({
  id: z.string().uuid("Invalid domain ID."),
  name: z
    .string()
    .trim()
    .min(1, "Domain name is required.")
    .max(80, "Domain name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export const createCategorySchema = z.object({
  domainId: z.string().uuid("Please select a domain."),
  parentCategoryId: z.string().uuid().nullable().optional().default(null),
  name: z
    .string()
    .trim()
    .min(1, "Category name is required.")
    .max(80, "Category name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export const updateCategorySchema = z.object({
  id: z.string().uuid("Invalid category ID."),
  domainId: z.string().uuid("Please select a domain."),
  parentCategoryId: z.string().uuid().nullable().optional().default(null),
  name: z
    .string()
    .trim()
    .min(1, "Category name is required.")
    .max(80, "Category name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export const createLearningItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Learning topic title is required.")
    .max(160, "Title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .default(""),
  personalNotes: z
    .string()
    .trim()
    .max(5000, "Personal notes must be 5000 characters or fewer.")
    .optional()
    .default(""),
  domainId: z.string().uuid().nullable().optional().default(null),
  categoryId: z.string().uuid().nullable().optional().default(null),
  priority: learningPrioritySchema.default("medium"),
  status: learningStatusSchema.default("pending"),
  isRecommended: z.boolean().default(false),
  startDate: isoDateOrEmptySchema.optional().default(""),
  targetDate: isoDateOrEmptySchema.optional().default(""),
});

export const updateLearningItemSchema = z.object({
  id: z.string().uuid("Invalid learning item ID."),
  title: z
    .string()
    .trim()
    .min(1, "Learning topic title is required.")
    .max(160, "Title must be 160 characters or fewer.")
    .optional(),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional(),
  personalNotes: z
    .string()
    .trim()
    .max(5000, "Personal notes must be 5000 characters or fewer.")
    .optional(),
  domainId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  priority: learningPrioritySchema.optional(),
  status: learningStatusSchema.optional(),
  isRecommended: z.boolean().optional(),
  startDate: isoDateOrEmptySchema.nullable().optional(),
  targetDate: isoDateOrEmptySchema.nullable().optional(),
  completedAt: z.string().nullable().optional(),
});

export const saveJournalEntrySchema = z
  .object({
    id: z.string().uuid().optional(),
    learningItemId: z.string().uuid("Invalid learning item ID."),
    entryDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Entry date must be YYYY-MM-DD."),
    title: z
      .string()
      .trim()
      .max(140, "Title must be 140 characters or fewer.")
      .optional()
      .default(""),
    whatLearned: z.string().trim().max(4000).optional().default(""),
    whatUnderstood: z.string().trim().max(4000).optional().default(""),
    difficulties: z.string().trim().max(4000).optional().default(""),
    keyConcepts: z.string().trim().max(4000).optional().default(""),
    practicalExperiments: z.string().trim().max(4000).optional().default(""),
    questions: z.string().trim().max(4000).optional().default(""),
    nextSteps: z.string().trim().max(4000).optional().default(""),
    content: z.string().trim().max(8000).optional().default(""),
  })
  .refine(
    (data) =>
      Boolean(
        data.content ||
          data.whatLearned ||
          data.whatUnderstood ||
          data.difficulties ||
          data.keyConcepts ||
          data.practicalExperiments ||
          data.questions ||
          data.nextSteps
      ),
    {
      message: "Please fill in at least one learning journal field.",
    }
  );

export const saveReferenceSchema = z.object({
  id: z.string().uuid().optional(),
  learningItemId: z.string().uuid("Invalid learning item ID."),
  title: z
    .string()
    .trim()
    .min(1, "Resource title is required.")
    .max(160, "Title must be 160 characters or fewer."),
  url: z
    .string()
    .trim()
    .url("Please enter a valid URL.")
    .refine(
      (val) => /^https?:\/\//i.test(val),
      "URL must start with http:// or https://"
    ),
  referenceType: learningReferenceTypeSchema.default("article"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export type CreateDomainInput = z.infer<typeof createDomainSchema>;
export type UpdateDomainInput = z.infer<typeof updateDomainSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateLearningItemInput = z.infer<typeof createLearningItemSchema>;
export type UpdateLearningItemInput = z.infer<typeof updateLearningItemSchema>;
export type SaveJournalEntryInput = z.infer<typeof saveJournalEntrySchema>;
export type SaveReferenceInput = z.infer<typeof saveReferenceSchema>;
