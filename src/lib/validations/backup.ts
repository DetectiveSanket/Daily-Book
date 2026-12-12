import { z } from "zod";
import {
  BACKUP_APP_ID,
  BACKUP_MODULE_KEYS,
  CSV_EXPORT_MODULES,
  RESTORE_MODES,
} from "@/types/backup";

export const exportQuerySchema = z.object({
  format: z.enum(["json", "zip", "csv"]).default("json"),
  modules: z
    .string()
    .optional()
    .transform((val) => {
      if (!val || val === "all") {
        return [...BACKUP_MODULE_KEYS];
      }
      const requested = val
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const validSet = new Set<string>(BACKUP_MODULE_KEYS);
      return requested.filter((item) => validSet.has(item)) as Array<
        (typeof BACKUP_MODULE_KEYS)[number]
      >;
    })
    .refine((arr) => arr.length > 0, {
      message: "Select at least one valid module to export.",
    }),
  csvModule: z.enum(CSV_EXPORT_MODULES).optional(),
  includeAttachments: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val === "true"),
});

const backupRowSchema = z.record(z.string(), z.unknown());

const SUPPORTED_MAJOR_VERSIONS = new Set(["1"]);

export function isSupportedBackupVersion(version: string): boolean {
  const major = version.trim().split(".")[0];
  return Boolean(major && SUPPORTED_MAJOR_VERSIONS.has(major));
}

export const backupMetaSchema = z.object({
  app: z.literal(BACKUP_APP_ID, {
    message: "This file is not a Personal Growth OS backup.",
  }),
  version: z
    .string()
    .trim()
    .min(1, "Backup version is missing.")
    .refine(isSupportedBackupVersion, {
      message:
        "Unsupported backup version. Only v1.x backups are supported.",
    }),
  exportedAt: z
    .string()
    .trim()
    .min(1, "Backup exportedAt timestamp is missing."),
  userId: z.string().trim().min(1, "Backup userId is missing."),
  userEmail: z.string().nullable().optional().default(null),
  modules: z.array(z.enum(BACKUP_MODULE_KEYS)).optional().default([]),
  counts: z.record(z.string(), z.number()).optional().default({}),
  attachmentSummary: z
    .object({
      total: z.number(),
      included: z.number(),
      failed: z.number(),
      failures: z
        .array(
          z.object({
            id: z.string(),
            fileName: z.string(),
            storagePath: z.string(),
            reason: z.string(),
          })
        )
        .optional()
        .default([]),
    })
    .optional(),
  incomplete: z.boolean().optional().default(false),
  warnings: z.array(z.string()).optional().default([]),
});

export const backupDataSchema = z.object({
  profiles: z.array(backupRowSchema).optional(),
  user_settings: z.array(backupRowSchema).optional(),
  daily_notes: z.array(backupRowSchema).optional(),
  tasks: z.array(backupRowSchema).optional(),
  recurrence_rules: z.array(backupRowSchema).optional(),
  daily_activities: z.array(backupRowSchema).optional(),
  task_history: z.array(backupRowSchema).optional(),
  domains: z.array(backupRowSchema).optional(),
  categories: z.array(backupRowSchema).optional(),
  learning_items: z.array(backupRowSchema).optional(),
  learning_journal_entries: z.array(backupRowSchema).optional(),
  learning_references: z.array(backupRowSchema).optional(),
  tool_vault_items: z.array(backupRowSchema).optional(),
  milestones: z.array(backupRowSchema).optional(),
  milestone_tasks: z.array(backupRowSchema).optional(),
  milestone_learning_items: z.array(backupRowSchema).optional(),
  inbox_items: z.array(backupRowSchema).optional(),
  reminders: z.array(backupRowSchema).optional(),
  attachments: z.array(backupRowSchema).optional(),
  year_blueprints: z.array(backupRowSchema).optional(),
  year_pillar_scores: z.array(backupRowSchema).optional(),
  year_goals: z.array(backupRowSchema).optional(),
  year_in_out_items: z.array(backupRowSchema).optional(),
});

export const backupPayloadSchema = z.object({
  meta: backupMetaSchema,
  data: backupDataSchema,
});

export const restoreRequestSchema = z.object({
  backup: backupPayloadSchema,
  mode: z.enum(RESTORE_MODES).default("skip_duplicates"),
  selectedModules: z
    .array(z.enum(BACKUP_MODULE_KEYS))
    .min(1, "Select at least one module to restore.")
    .optional(),
});
