import { z } from "zod";
import { normalizeOptionalUrl, parseToolVaultTags } from "@/lib/utils/tool-vault";
import {
  TOOL_VAULT_KINDS,
  TOOL_VAULT_PRICING_OPTIONS,
  TOOL_VAULT_TRY_STATUSES,
} from "@/types/tool-vault";

const optionalHttpUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => normalizeOptionalUrl(val))
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "URL must start with http:// or https:// (or be a valid domain)"
  );

export const createToolVaultItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(140, "Name must be 140 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required so you remember what it does")
    .max(2000, "Description must be 2000 characters or fewer"),
  resourceKind: z.enum(TOOL_VAULT_KINDS).optional(),
  url: optionalHttpUrlSchema,
  useCases: z.string().trim().max(2000).optional().default(""),
  discoveredFrom: z.string().trim().max(200).optional().default(""),
  pricing: z.enum(TOOL_VAULT_PRICING_OPTIONS).nullable().optional(),
  tags: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => parseToolVaultTags(val)),
  tryStatus: z.enum(TOOL_VAULT_TRY_STATUSES).optional().default("saved"),
  isFavorite: z.boolean().optional().default(false),
  domainId: z.string().uuid().nullable().optional().default(null),
  categoryId: z.string().uuid().nullable().optional().default(null),
});

export const updateToolVaultItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Name is required").max(140).optional(),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(2000)
    .optional(),
  resourceKind: z.enum(TOOL_VAULT_KINDS).optional(),
  url: optionalHttpUrlSchema,
  useCases: z.string().trim().max(2000).optional(),
  discoveredFrom: z.string().trim().max(200).optional(),
  pricing: z.enum(TOOL_VAULT_PRICING_OPTIONS).nullable().optional(),
  tags: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => (val === undefined ? undefined : parseToolVaultTags(val))),
  tryStatus: z.enum(TOOL_VAULT_TRY_STATUSES).optional(),
  isFavorite: z.boolean().optional(),
  domainId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
});

export type CreateToolVaultItemInput = z.input<typeof createToolVaultItemSchema>;
export type UpdateToolVaultItemInput = z.input<typeof updateToolVaultItemSchema>;
