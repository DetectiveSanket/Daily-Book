export const BACKUP_APP_ID = "personal-growth-os" as const;
export const BACKUP_FORMAT_VERSION = "1.0.0" as const;

export const BACKUP_MODULE_KEYS = [
  "profile_settings",
  "tasks",
  "end_notes",
  "learning",
  "milestones",
  "inbox",
  "reminders",
  "aim_of_year",
  "attachments",
] as const;

export type BackupModuleKey = (typeof BACKUP_MODULE_KEYS)[number];

export const CSV_EXPORT_MODULES = [
  "tasks",
  "end_notes",
  "learning",
  "inbox",
  "milestones",
] as const;

export type CsvExportModule = (typeof CSV_EXPORT_MODULES)[number];

export const RESTORE_MODES = [
  "skip_duplicates",
  "merge_update",
  "insert_as_new",
] as const;

export type RestoreMode = (typeof RESTORE_MODES)[number];

export type BackupRecord = Record<string, unknown>;

export interface BackupModuleDefinition {
  key: BackupModuleKey;
  label: string;
  description: string;
  tables: readonly BackupTableName[];
}

export const BACKUP_TABLE_NAMES = [
  "profiles",
  "user_settings",
  "daily_notes",
  "tasks",
  "recurrence_rules",
  "daily_activities",
  "task_history",
  "domains",
  "categories",
  "learning_items",
  "learning_journal_entries",
  "learning_references",
  "tool_vault_items",
  "milestones",
  "milestone_tasks",
  "milestone_learning_items",
  "inbox_items",
  "reminders",
  "attachments",
  "year_blueprints",
  "year_pillar_scores",
  "year_goals",
  "year_in_out_items",
] as const;

export type BackupTableName = (typeof BACKUP_TABLE_NAMES)[number];

export const BACKUP_MODULES: readonly BackupModuleDefinition[] = [
  {
    key: "profile_settings",
    label: "Profile & Settings",
    description: "Display name, timezone, avatar path, and workspace/reminder preferences.",
    tables: ["profiles", "user_settings"],
  },
  {
    key: "tasks",
    label: "Tasks, Recurrence & History",
    description: "Tasks, recurring task rules, and postponement/status audit history.",
    tables: ["tasks", "recurrence_rules", "task_history"],
  },
  {
    key: "end_notes",
    label: "END Notes & Daily Activities",
    description: "Daily notes, reflections, mood/ratings, custom sections, and planned/unplanned activities.",
    tables: ["daily_notes", "daily_activities"],
  },
  {
    key: "learning",
    label: "Learning & Exploration",
    description: "Domains, categories, learning items, journal entries, references, and Tool Vault.",
    tables: ["domains", "categories", "learning_items", "learning_journal_entries", "learning_references", "tool_vault_items"],
  },
  {
    key: "milestones",
    label: "Milestones & Links",
    description: "Personal milestones and linked tasks/learning items.",
    tables: ["milestones", "milestone_tasks", "milestone_learning_items"],
  },
  {
    key: "inbox",
    label: "Inbox & Quick Capture",
    description: "Captured inbox items and conversion links.",
    tables: ["inbox_items"],
  },
  {
    key: "reminders",
    label: "Reminders",
    description: "Scheduled reminders and related record links.",
    tables: ["reminders"],
  },
  {
    key: "aim_of_year",
    label: "Aim of the Year",
    description: "Annual blueprints, pillar scores, goals, ins/outs, and time capsule.",
    tables: ["year_blueprints", "year_pillar_scores", "year_goals", "year_in_out_items"],
  },
  {
    key: "attachments",
    label: "Attachments",
    description: "Attachment metadata and uploaded files (included in ZIP backups).",
    tables: ["attachments"],
  },
] as const;

export interface AttachmentExportFailure {
  id: string;
  fileName: string;
  storagePath: string;
  reason: string;
}

export interface AttachmentExportSummary {
  total: number;
  included: number;
  failed: number;
  failures: AttachmentExportFailure[];
}

export interface BackupMeta {
  app: typeof BACKUP_APP_ID;
  version: string;
  exportedAt: string;
  userId: string;
  userEmail: string | null;
  modules: BackupModuleKey[];
  counts: Partial<Record<BackupTableName, number>>;
  attachmentSummary?: AttachmentExportSummary;
  incomplete: boolean;
  warnings: string[];
}

export interface BackupDataPayload {
  profiles?: BackupRecord[];
  user_settings?: BackupRecord[];
  daily_notes?: BackupRecord[];
  tasks?: BackupRecord[];
  recurrence_rules?: BackupRecord[];
  daily_activities?: BackupRecord[];
  task_history?: BackupRecord[];
  domains?: BackupRecord[];
  categories?: BackupRecord[];
  learning_items?: BackupRecord[];
  learning_journal_entries?: BackupRecord[];
  learning_references?: BackupRecord[];
  tool_vault_items?: BackupRecord[];
  milestones?: BackupRecord[];
  milestone_tasks?: BackupRecord[];
  milestone_learning_items?: BackupRecord[];
  inbox_items?: BackupRecord[];
  reminders?: BackupRecord[];
  attachments?: BackupRecord[];
  year_blueprints?: BackupRecord[];
  year_pillar_scores?: BackupRecord[];
  year_goals?: BackupRecord[];
  year_in_out_items?: BackupRecord[];
}

export interface CompleteBackupPayload {
  meta: BackupMeta;
  data: BackupDataPayload;
}

export interface TablePreviewStats {
  table: BackupTableName;
  totalInBackup: number;
  newCount: number;
  duplicateCount: number;
}

export interface ModulePreviewStats {
  module: BackupModuleKey;
  label: string;
  totalInBackup: number;
  newCount: number;
  duplicateCount: number;
  tables: TablePreviewStats[];
}

export interface BackupPreviewResult {
  valid: boolean;
  meta: {
    app: string;
    version: string;
    exportedAt: string;
    sourceUserId: string;
    sourceUserEmail: string | null;
    sourceUserMismatch: boolean;
    incomplete: boolean;
    warnings: string[];
  };
  totalRecords: number;
  totalNew: number;
  totalDuplicates: number;
  availableModules: BackupModuleKey[];
  modules: ModulePreviewStats[];
}

export interface TableRestoreOutcome {
  table: BackupTableName;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: string[];
}

export interface RestoreResult {
  success: boolean;
  incomplete: boolean;
  mode: RestoreMode;
  totals: {
    inserted: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  tables: TableRestoreOutcome[];
  warnings: string[];
}
