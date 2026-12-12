import { randomUUID } from "node:crypto";
import {
  BACKUP_MODULES,
  BACKUP_TABLE_NAMES,
  type BackupDataPayload,
  type BackupModuleKey,
  type BackupPreviewResult,
  type BackupRecord,
  type BackupTableName,
  type CompleteBackupPayload,
  type ModulePreviewStats,
  type RestoreMode,
  type TablePreviewStats,
} from "@/types/backup";

export interface ExistingTableIndex {
  ids: Set<string>;
  naturalKeys: Map<string, string>; // naturalKey -> existing row id
}

export type ExistingDataLookup = Partial<Record<BackupTableName, ExistingTableIndex>>;

export const TABLE_RESTORE_ORDER: readonly BackupTableName[] = [
  "profiles",
  "user_settings",
  "domains",
  "categories",
  "tasks",
  "recurrence_rules",
  "daily_notes",
  "daily_activities",
  "task_history",
  "learning_items",
  "learning_journal_entries",
  "learning_references",
  "tool_vault_items",
  "milestones",
  "milestone_tasks",
  "milestone_learning_items",
  "inbox_items",
  "reminders",
  "year_blueprints",
  "year_pillar_scores",
  "year_goals",
  "year_in_out_items",
  "attachments",
] as const;

export function getTablesForModules(
  modules: readonly BackupModuleKey[]
): BackupTableName[] {
  const moduleSet = new Set(modules);
  const selected = new Set<BackupTableName>();
  for (const mod of BACKUP_MODULES) {
    if (moduleSet.has(mod.key)) {
      for (const table of mod.tables) {
        selected.add(table);
      }
    }
  }
  return TABLE_RESTORE_ORDER.filter((table) => selected.has(table));
}

export function getAvailableModulesInBackup(
  data: BackupDataPayload
): BackupModuleKey[] {
  const available: BackupModuleKey[] = [];
  for (const mod of BACKUP_MODULES) {
    const hasRows = mod.tables.some((table) => {
      const rows = data[table];
      return Array.isArray(rows) && rows.length > 0;
    });
    if (hasRows) {
      available.push(mod.key);
    }
  }
  return available;
}

/**
 * Computes a deterministic natural key for tables with unique business constraints
 * so duplicates are detected even if IDs differ.
 */
export function getNaturalKeyForRow(
  table: BackupTableName,
  row: BackupRecord,
  resolvedIds?: Map<string, string>
): string | null {
  const resolve = (val: unknown) => {
    if (typeof val !== "string") return "";
    return resolvedIds?.get(val) ?? val;
  };

  switch (table) {
    case "profiles":
    case "user_settings":
      return "singleton";
    case "daily_notes": {
      const localDate = typeof row.local_date === "string" ? row.local_date.trim() : "";
      return localDate ? `date:${localDate}` : null;
    }
    case "domains": {
      if (row.archived_at) return null;
      const name = typeof row.name === "string" ? row.name.trim().toLowerCase() : "";
      return name ? `name:${name}` : null;
    }
    case "year_blueprints": {
      const year = typeof row.year === "number" ? row.year : Number(row.year);
      return Number.isFinite(year) ? `year:${year}` : null;
    }
    case "year_pillar_scores": {
      const blueprintId = resolve(row.blueprint_id);
      const pillar = typeof row.pillar === "string" ? row.pillar : "";
      return blueprintId && pillar ? `bp_pillar:${blueprintId}:${pillar}` : null;
    }
    case "milestone_tasks": {
      const milestoneId = resolve(row.milestone_id);
      const taskId = resolve(row.task_id);
      return milestoneId && taskId ? `mt:${milestoneId}:${taskId}` : null;
    }
    case "milestone_learning_items": {
      const milestoneId = resolve(row.milestone_id);
      const itemId = resolve(row.learning_item_id);
      return milestoneId && itemId ? `mli:${milestoneId}:${itemId}` : null;
    }
    case "daily_activities": {
      if (row.archived_at) return null;
      if (typeof row.occurrence_key === "string" && row.occurrence_key.trim()) {
        return `occ:${row.occurrence_key.trim()}`;
      }
      const taskId = resolve(row.task_id);
      const scheduledDate =
        typeof row.scheduled_date === "string" ? row.scheduled_date.trim() : "";
      if (taskId && scheduledDate) {
        return `task_date:${taskId}:${scheduledDate}`;
      }
      return null;
    }
    case "attachments": {
      const bucket = typeof row.storage_bucket === "string" ? row.storage_bucket : "";
      const path = typeof row.storage_path === "string" ? row.storage_path : "";
      return bucket && path ? `storage:${bucket}:${path}` : null;
    }
    default:
      return null;
  }
}

export function buildExistingTableIndex(
  table: BackupTableName,
  rows: readonly BackupRecord[]
): ExistingTableIndex {
  const ids = new Set<string>();
  const naturalKeys = new Map<string, string>();

  for (const row of rows) {
    const id =
      table === "user_settings"
        ? typeof row.user_id === "string"
          ? row.user_id
          : ""
        : typeof row.id === "string"
          ? row.id
          : "";
    if (id) {
      ids.add(id);
    }
    const nk = getNaturalKeyForRow(table, row);
    if (nk && id) {
      naturalKeys.set(nk, id);
    }
  }

  return { ids, naturalKeys };
}

/**
 * Topologically orders rows for self-referential tables (categories, daily_activities)
 * so parent rows are processed before their children.
 */
export function sortSelfReferentialRows(
  rows: readonly BackupRecord[],
  parentField: string
): BackupRecord[] {
  const byId = new Map<string, BackupRecord>();
  for (const row of rows) {
    if (typeof row.id === "string") {
      byId.set(row.id, row);
    }
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: BackupRecord[] = [];

  function visit(row: BackupRecord) {
    const id = typeof row.id === "string" ? row.id : "";
    if (!id) {
      ordered.push(row);
      return;
    }
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      // Cycle guard: break cycle gracefully
      visited.add(id);
      ordered.push(row);
      return;
    }

    visiting.add(id);
    const parentId = row[parentField];
    if (typeof parentId === "string" && byId.has(parentId) && parentId !== id) {
      visit(byId.get(parentId)!);
    }
    visiting.delete(id);
    visited.add(id);
    ordered.push(row);
  }

  for (const row of rows) {
    visit(row);
  }

  return ordered;
}

/**
 * Analyzes a validated backup against the authenticated user's existing records
 * to produce a preview with duplicate detection counts.
 */
export function analyzeBackupForRestore(
  backup: CompleteBackupPayload,
  authenticatedUserId: string,
  existingLookup: ExistingDataLookup
): BackupPreviewResult {
  const availableModules = getAvailableModulesInBackup(backup.data);
  const warnings = [...(backup.meta.warnings ?? [])];

  const sourceUserMismatch = backup.meta.userId !== authenticatedUserId;
  if (sourceUserMismatch) {
    warnings.push(
      "This backup was exported from a different account ID. Restored records will be assigned to your currently signed-in account."
    );
  }
  if (backup.meta.incomplete) {
    warnings.push(
      "The original export was marked incomplete. Some records or attachments may be missing."
    );
  }

  let totalRecords = 0;
  let totalNew = 0;
  let totalDuplicates = 0;
  const modules: ModulePreviewStats[] = [];

  for (const mod of BACKUP_MODULES) {
    if (!availableModules.includes(mod.key)) continue;

    let modTotal = 0;
    let modNew = 0;
    let modDuplicates = 0;
    const tableStats: TablePreviewStats[] = [];

    for (const table of mod.tables) {
      const rows = backup.data[table] ?? [];
      if (rows.length === 0) continue;

      const existing = existingLookup[table] ?? {
        ids: new Set<string>(),
        naturalKeys: new Map<string, string>(),
      };

      let dupCount = 0;
      for (const row of rows) {
        const rowId =
          table === "user_settings"
            ? authenticatedUserId
            : typeof row.id === "string"
              ? row.id
              : "";
        const nk = getNaturalKeyForRow(table, row);
        const isDupById =
          table === "profiles"
            ? existing.ids.size > 0
            : table === "user_settings"
              ? existing.ids.size > 0
              : Boolean(rowId && existing.ids.has(rowId));
        const isDupByNaturalKey = Boolean(nk && existing.naturalKeys.has(nk));

        if (isDupById || isDupByNaturalKey) {
          dupCount += 1;
        }
      }

      const newCount = rows.length - dupCount;
      modTotal += rows.length;
      modNew += newCount;
      modDuplicates += dupCount;

      tableStats.push({
        table,
        totalInBackup: rows.length,
        newCount,
        duplicateCount: dupCount,
      });
    }

    totalRecords += modTotal;
    totalNew += modNew;
    totalDuplicates += modDuplicates;

    modules.push({
      module: mod.key,
      label: mod.label,
      totalInBackup: modTotal,
      newCount: modNew,
      duplicateCount: modDuplicates,
      tables: tableStats,
    });
  }

  return {
    valid: true,
    meta: {
      app: backup.meta.app,
      version: backup.meta.version,
      exportedAt: backup.meta.exportedAt,
      sourceUserId: backup.meta.userId,
      sourceUserEmail: backup.meta.userEmail ?? null,
      sourceUserMismatch,
      incomplete: Boolean(backup.meta.incomplete),
      warnings,
    },
    totalRecords,
    totalNew,
    totalDuplicates,
    availableModules,
    modules,
  };
}

/**
 * Prepares a backup row for insertion/upsert by enforcing the authenticated user's
 * ownership and remapping foreign keys according to the idMap.
 */
export function prepareRowForRestore(
  table: BackupTableName,
  rawRow: BackupRecord,
  targetUserId: string,
  mode: RestoreMode,
  idMap: Map<string, string>
): { prepared: BackupRecord; sourceId: string; targetId: string } {
  const copy: BackupRecord = { ...rawRow };

  if (table === "profiles") {
    copy.id = targetUserId;
    return {
      prepared: copy,
      sourceId: typeof rawRow.id === "string" ? rawRow.id : targetUserId,
      targetId: targetUserId,
    };
  }

  if (table === "user_settings") {
    copy.user_id = targetUserId;
    return {
      prepared: copy,
      sourceId: typeof rawRow.user_id === "string" ? rawRow.user_id : targetUserId,
      targetId: targetUserId,
    };
  }

  const sourceId = typeof rawRow.id === "string" ? rawRow.id : randomUUID();
  let targetId = idMap.get(sourceId);
  if (!targetId) {
    targetId = mode === "insert_as_new" ? randomUUID() : sourceId;
    idMap.set(sourceId, targetId);
  }

  copy.id = targetId;
  copy.user_id = targetUserId;

  const remapField = (field: string) => {
    const val = copy[field];
    if (typeof val === "string" && idMap.has(val)) {
      copy[field] = idMap.get(val);
    }
  };

  switch (table) {
    case "categories":
      remapField("domain_id");
      remapField("parent_category_id");
      break;
    case "recurrence_rules":
      remapField("template_task_id");
      break;
    case "daily_activities":
      remapField("daily_note_id");
      remapField("task_id");
      remapField("recurrence_rule_id");
      remapField("carried_from_activity_id");
      break;
    case "task_history":
      remapField("task_id");
      remapField("daily_activity_id");
      break;
    case "learning_items":
    case "tool_vault_items":
      remapField("domain_id");
      remapField("category_id");
      break;
    case "learning_journal_entries":
    case "learning_references":
      remapField("learning_item_id");
      break;
    case "milestones":
      remapField("domain_id");
      remapField("category_id");
      break;
    case "milestone_tasks":
      remapField("milestone_id");
      remapField("task_id");
      break;
    case "milestone_learning_items":
      remapField("milestone_id");
      remapField("learning_item_id");
      break;
    case "inbox_items":
      remapField("converted_record_id");
      break;
    case "reminders":
      remapField("related_record_id");
      break;
    case "year_pillar_scores":
    case "year_goals":
    case "year_in_out_items":
      remapField("blueprint_id");
      break;
    case "attachments":
      remapField("owner_record_id");
      break;
  }

  return { prepared: copy, sourceId, targetId };
}

export function isKnownBackupTable(name: string): name is BackupTableName {
  return (BACKUP_TABLE_NAMES as readonly string[]).includes(name);
}
