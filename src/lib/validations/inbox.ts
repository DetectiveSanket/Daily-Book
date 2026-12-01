import { z } from "zod";

export const INBOX_ITEM_TYPES = [
  "task",
  "idea",
  "learning",
  "link",
  "note",
  "reminder",
] as const;

export const INBOX_ITEM_PRIORITIES = ["low", "medium", "high"] as const;

export const END_NOTE_INSERT_TARGETS = [
  "unplanned_activity",
  "learning_note",
  "unplanned_note",
  "overall_summary",
  "tomorrow_note",
] as const;

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2000, "URL must be 2000 characters or fewer")
  .refine(
    (val) => val === "" || /^https?:\/\/.+/i.test(val),
    "URL must start with http:// or https://"
  )
  .optional()
  .nullable();

export const createInboxItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or fewer"),
  content: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer")
    .optional()
    .default(""),
  suggestedType: z.enum(INBOX_ITEM_TYPES).default("note"),
  priority: z.enum(INBOX_ITEM_PRIORITIES).nullable().optional().default(null),
  externalUrl: optionalHttpUrlSchema,
});

export type CreateInboxItemInput = z.input<typeof createInboxItemSchema>;

export const updateInboxItemSchema = z.object({
  id: z.string().uuid("Invalid inbox item id"),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or fewer")
    .optional(),
  content: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer")
    .optional(),
  suggestedType: z.enum(INBOX_ITEM_TYPES).optional(),
  priority: z.enum(INBOX_ITEM_PRIORITIES).nullable().optional(),
  externalUrl: optionalHttpUrlSchema,
});

export type UpdateInboxItemInput = z.infer<typeof updateInboxItemSchema>;

export const convertInboxToTaskSchema = z.object({
  inboxItemId: z.string().uuid("Invalid inbox item id"),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Scheduled date must be YYYY-MM-DD"),
  priority: z.enum(INBOX_ITEM_PRIORITIES).optional().default("medium"),
  isFocus: z.boolean().optional().default(false),
});

export type ConvertInboxToTaskInput = z.input<typeof convertInboxToTaskSchema>;

export const convertInboxToLearningSchema = z.object({
  inboxItemId: z.string().uuid("Invalid inbox item id"),
  domainId: z.string().uuid("Invalid domain id").nullable().optional(),
  priority: z.enum(INBOX_ITEM_PRIORITIES).optional().default("medium"),
});

export type ConvertInboxToLearningInput = z.input<
  typeof convertInboxToLearningSchema
>;

export const addInboxToEndNoteSchema = z.object({
  inboxItemId: z.string().uuid("Invalid inbox item id"),
  localDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  target: z.enum(END_NOTE_INSERT_TARGETS).default("unplanned_activity"),
});

export type AddInboxToEndNoteInput = z.input<typeof addInboxToEndNoteSchema>;
