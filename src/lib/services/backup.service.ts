import type { User } from "@supabase/supabase-js";
import { PRIVATE_AVATAR_BUCKET } from "@/lib/services/profile.service";
import {
  isMissingToolVaultTableError,
  parseFallbackVaultItems,
} from "@/lib/services/tool-vault.service";
import { createClient } from "@/lib/supabase/server";
import {
  analyzeBackupForRestore,
  buildExistingTableIndex,
  getNaturalKeyForRow,
  getTablesForModules,
  prepareRowForRestore,
  sortSelfReferentialRows,
  type ExistingDataLookup,
} from "@/lib/utils/backup-restore";
import { buildModuleCsv } from "@/lib/utils/csv";
import { createZipArchive, type ZipEntryInput } from "@/lib/utils/zip";
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  BACKUP_MODULE_KEYS,
  CSV_EXPORT_MODULES,
  type AttachmentExportFailure,
  type BackupDataPayload,
  type BackupModuleKey,
  type BackupPreviewResult,
  type BackupRecord,
  type BackupTableName,
  type CompleteBackupPayload,
  type CsvExportModule,
  type RestoreMode,
  type RestoreResult,
  type TableRestoreOutcome,
} from "@/types/backup";

const PAGE_SIZE = 1000;
const TABLE_FETCH_CONCURRENCY = 5;
const ATTACHMENT_DOWNLOAD_CONCURRENCY = 4;
const UNCOMPRESSED_MIME_PREFIXES = ["image/", "application/pdf", "video/", "audio/"];

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function getUserColumn(table: BackupTableName): "id" | "user_id" {
  return table === "profiles" ? "id" : "user_id";
}

function getOrderColumn(table: BackupTableName): string {
  switch (table) {
    case "profiles":
      return "id";
    case "user_settings":
      return "user_id";
    default:
      return "created_at";
  }
}

async function fetchAllUserRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: BackupTableName,
  userId: string
): Promise<{ rows: BackupRecord[]; error: string | null }> {
  const userCol = getUserColumn(table);
  const orderCol = getOrderColumn(table);
  const allRows: BackupRecord[] = [];
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq(userCol, userId)
      .order(orderCol, { ascending: true })
      .range(from, to);

    if (error) {
      return { rows: allRows, error: error.message };
    }

    const batch = (data ?? []) as BackupRecord[];
    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return { rows: allRows, error: null };
}

function isCompressibleMime(mimeType: string): boolean {
  return !UNCOMPRESSED_MIME_PREFIXES.some((prefix) =>
    mimeType.toLowerCase().startsWith(prefix)
  );
}

function sanitizeFilenameSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

async function recordLastSuccessfulExport(
  supabase: Awaited<ReturnType<typeof createClient>>,
  exportedAt: string
): Promise<void> {
  try {
    await supabase.auth.updateUser({
      data: { last_backup_at: exportedAt },
    });
  } catch {
    // Non-fatal: do not fail the export if metadata timestamp update fails
  }
}

export async function generateCompleteBackup(
  user: User,
  modules: readonly BackupModuleKey[] = BACKUP_MODULE_KEYS,
  options?: { recordTimestamp?: boolean }
): Promise<CompleteBackupPayload> {
  const supabase = await createClient();
  const tables = getTablesForModules(modules);
  const exportedAt = new Date().toISOString();

  const data: BackupDataPayload = {};
  const counts: Partial<Record<BackupTableName, number>> = {};
  const warnings: string[] = [];
  let incomplete = false;

  const tableResults = await mapWithConcurrency(
    tables,
    TABLE_FETCH_CONCURRENCY,
    async (table) => ({
      table,
      ...(await fetchAllUserRows(supabase, table, user.id)),
    })
  );

  for (const { table, rows, error } of tableResults) {
    if (error) {
      if (
        table === "tool_vault_items" &&
        isMissingToolVaultTableError({ message: error })
      ) {
        const fallbackRows = parseFallbackVaultItems(
          user.user_metadata?.tool_vault_fallback,
          user.id
        ).map((item) => ({
          id: item.id,
          user_id: user.id,
          domain_id: item.domainId,
          category_id: item.categoryId,
          name: item.name,
          description: item.description,
          resource_kind: item.resourceKind,
          url: item.url,
          use_cases: item.useCases || null,
          discovered_from: item.discoveredFrom || null,
          pricing: item.pricing,
          tags: item.tags,
          try_status: item.tryStatus,
          is_favorite: item.isFavorite,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
        }));
        data[table] = fallbackRows;
        counts[table] = fallbackRows.length;
        continue;
      }
      incomplete = true;
      warnings.push(`Failed to export ${table}: ${error}`);
      data[table] = [];
      counts[table] = 0;
    } else {
      data[table] = rows;
      counts[table] = rows.length;
    }
  }

  if (!incomplete && (options?.recordTimestamp ?? true)) {
    await recordLastSuccessfulExport(supabase, exportedAt);
  }

  return {
    meta: {
      app: BACKUP_APP_ID,
      version: BACKUP_FORMAT_VERSION,
      exportedAt,
      userId: user.id,
      userEmail: user.email ?? null,
      modules: [...modules],
      counts,
      incomplete,
      warnings,
    },
    data,
  };
}

export async function generateCsvExport(
  user: User,
  csvModule: CsvExportModule
): Promise<{
  filename: string;
  csv: string;
  rowCount: number;
  incomplete: boolean;
  warnings: string[];
}> {
  const supabase = await createClient();
  const warnings: string[] = [];
  let incomplete = false;

  const tablesNeeded: BackupTableName[] =
    csvModule === "tasks"
      ? ["tasks"]
      : csvModule === "end_notes"
        ? ["daily_notes"]
        : csvModule === "inbox"
          ? ["inbox_items"]
          : csvModule === "learning"
            ? ["learning_items", "domains", "categories"]
            : ["milestones", "domains", "categories"];

  const context: Record<string, BackupRecord[]> = {};
  const csvResults = await Promise.all(
    tablesNeeded.map(async (table) => ({
      table,
      ...(await fetchAllUserRows(supabase, table, user.id)),
    }))
  );

  for (const { table, rows, error } of csvResults) {
    if (error) {
      incomplete = true;
      warnings.push(`Failed to export ${table}: ${error}`);
      context[table] = [];
    } else {
      context[table] = rows;
    }
  }

  const { filenamePrefix, csv, rowCount } = buildModuleCsv(csvModule, context);
  const dateSlug = new Date().toISOString().slice(0, 10);

  if (!incomplete) {
    await recordLastSuccessfulExport(supabase, new Date().toISOString());
  }

  return {
    filename: `personal-growth-os-${filenamePrefix}-${dateSlug}.csv`,
    csv,
    rowCount,
    incomplete,
    warnings,
  };
}

export async function generateZipBackup(
  user: User,
  modules: readonly BackupModuleKey[] = BACKUP_MODULE_KEYS,
  includeAttachments = true
): Promise<{
  archive: Uint8Array;
  filename: string;
  meta: CompleteBackupPayload["meta"];
}> {
  const supabase = await createClient();
  const payload = await generateCompleteBackup(user, modules, {
    recordTimestamp: false,
  });
  const entries: ZipEntryInput[] = [];
  const dateSlug = payload.meta.exportedAt.slice(0, 10);

  // Add CSVs for any selected CSV-supported modules
  const csvModuleMap: Record<CsvExportModule, BackupModuleKey> = {
    tasks: "tasks",
    end_notes: "end_notes",
    learning: "learning",
    inbox: "inbox",
    milestones: "milestones",
  };

  for (const csvMod of CSV_EXPORT_MODULES) {
    if (modules.includes(csvModuleMap[csvMod])) {
      const { filenamePrefix, csv } = buildModuleCsv(csvMod, {
        tasks: payload.data.tasks,
        daily_notes: payload.data.daily_notes,
        learning_items: payload.data.learning_items,
        inbox_items: payload.data.inbox_items,
        milestones: payload.data.milestones,
        domains: payload.data.domains,
        categories: payload.data.categories,
      });
      entries.push({
        name: `csv/${filenamePrefix}.csv`,
        data: csv,
        compress: true,
      });
    }
  }

  // Download attachments if requested and attachments module is selected
  if (includeAttachments && modules.includes("attachments")) {
    const attachmentRows = payload.data.attachments ?? [];
    const failures: AttachmentExportFailure[] = [];
    let included = 0;

    const manifestItems: Array<Record<string, unknown>> = [];

    const downloadedAttachments = await mapWithConcurrency(
      attachmentRows,
      ATTACHMENT_DOWNLOAD_CONCURRENCY,
      async (row) => {
        const id = typeof row.id === "string" ? row.id : "unknown";
        const fileName =
          typeof row.file_name === "string" ? row.file_name : `${id}.bin`;
        const bucket =
          typeof row.storage_bucket === "string"
            ? row.storage_bucket
            : PRIVATE_AVATAR_BUCKET;
        const storagePath =
          typeof row.storage_path === "string" ? row.storage_path : "";
        const mimeType =
          typeof row.mime_type === "string"
            ? row.mime_type
            : "application/octet-stream";

        if (!storagePath.startsWith(`${user.id}/`)) {
          return {
            ok: false as const,
            failure: {
              id,
              fileName,
              storagePath,
              reason:
                "Skipped attachment outside authenticated user's storage folder.",
            },
          };
        }

        const { data: blob, error } = await supabase.storage
          .from(bucket)
          .download(storagePath);

        if (error || !blob) {
          return {
            ok: false as const,
            failure: {
              id,
              fileName,
              storagePath,
              reason: error?.message ?? "File not found in storage.",
            },
          };
        }

        const bytes = new Uint8Array(await blob.arrayBuffer());
        const zipPath = `attachments/${id}_${sanitizeFilenameSegment(fileName)}`;

        return {
          ok: true as const,
          entry: {
            name: zipPath,
            data: bytes,
            compress: isCompressibleMime(mimeType),
          },
          manifest: {
            id,
            owner_record_type: row.owner_record_type,
            owner_record_id: row.owner_record_id,
            file_name: fileName,
            mime_type: mimeType,
            size_bytes: row.size_bytes,
            zip_path: zipPath,
          },
        };
      }
    );

    for (const item of downloadedAttachments) {
      if (!item.ok) {
        failures.push(item.failure);
      } else {
        entries.push(item.entry);
        manifestItems.push(item.manifest);
        included += 1;
      }
    }

    // Also export user's private avatar if stored in personal-growth-private
    const profileAvatarPath =
      typeof payload.data.profiles?.[0]?.avatar_url === "string"
        ? payload.data.profiles[0].avatar_url
        : null;

    if (
      profileAvatarPath &&
      profileAvatarPath.startsWith(`${user.id}/`)
    ) {
      const { data: avatarBlob } = await supabase.storage
        .from(PRIVATE_AVATAR_BUCKET)
        .download(profileAvatarPath);

      if (avatarBlob) {
        const avatarBytes = new Uint8Array(await avatarBlob.arrayBuffer());
        const ext = profileAvatarPath.split(".").pop() ?? "png";
        entries.push({
          name: `attachments/profile-avatar.${sanitizeFilenameSegment(ext)}`,
          data: avatarBytes,
          compress: false,
        });
      }
    }

    if (failures.length > 0) {
      payload.meta.incomplete = true;
      payload.meta.warnings.push(
        `${failures.length} attachment file(s) could not be downloaded and were omitted from the ZIP.`
      );
    }

    payload.meta.attachmentSummary = {
      total: attachmentRows.length,
      included,
      failed: failures.length,
      failures,
    };

    entries.push({
      name: "attachments/manifest.json",
      data: JSON.stringify(
        {
          exportedAt: payload.meta.exportedAt,
          summary: payload.meta.attachmentSummary,
          files: manifestItems,
        },
        null,
        2
      ),
      compress: true,
    });
  }

  // Add complete backup JSON (placed after attachmentSummary is populated)
  entries.unshift({
    name: "backup.json",
    data: JSON.stringify(payload, null, 2),
    compress: true,
  });

  if (!payload.meta.incomplete) {
    await recordLastSuccessfulExport(supabase, payload.meta.exportedAt);
  }

  return {
    archive: createZipArchive(entries),
    filename: `personal-growth-os-backup-${dateSlug}.zip`,
    meta: payload.meta,
  };
}

async function fetchExistingLookup(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  tables: readonly BackupTableName[]
): Promise<ExistingDataLookup> {
  const lookup: ExistingDataLookup = {};

  const tableResults = await mapWithConcurrency(
    tables,
    TABLE_FETCH_CONCURRENCY,
    async (table) => ({
      table,
      ...(await fetchAllUserRows(supabase, table, userId)),
    })
  );

  for (const { table, rows, error } of tableResults) {
    if (!error) {
      lookup[table] = buildExistingTableIndex(table, rows);
    } else {
      lookup[table] = { ids: new Set(), naturalKeys: new Map() };
    }
  }

  return lookup;
}

export async function previewBackupRestore(
  userId: string,
  backup: CompleteBackupPayload
): Promise<BackupPreviewResult> {
  const supabase = await createClient();
  const tablesPresent = (Object.keys(backup.data) as BackupTableName[]).filter(
    (table) => Array.isArray(backup.data[table]) && backup.data[table]!.length > 0
  );

  const existingLookup = await fetchExistingLookup(
    supabase,
    userId,
    tablesPresent
  );

  return analyzeBackupForRestore(backup, userId, existingLookup);
}

export async function executeBackupRestore(
  user: User,
  backup: CompleteBackupPayload,
  mode: RestoreMode,
  selectedModules?: readonly BackupModuleKey[]
): Promise<RestoreResult> {
  const supabase = await createClient();
  const modulesToRestore =
    selectedModules && selectedModules.length > 0
      ? selectedModules
      : BACKUP_MODULE_KEYS;

  const tablesToRestore = getTablesForModules(modulesToRestore).filter(
    (table) => Array.isArray(backup.data[table]) && backup.data[table]!.length > 0
  );

  const existingLookup = await fetchExistingLookup(
    supabase,
    user.id,
    tablesToRestore
  );

  const idMap = new Map<string, string>();
  const tableOutcomes: TableRestoreOutcome[] = [];
  const warnings: string[] = [];
  const sourceUserMismatch = backup.meta.userId !== user.id;

  let totalInserted = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalFailed = 0;

  for (const table of tablesToRestore) {
    let rows = [...(backup.data[table] ?? [])];

    if (table === "categories") {
      rows = sortSelfReferentialRows(rows, "parent_category_id");
    } else if (table === "daily_activities") {
      rows = sortSelfReferentialRows(rows, "carried_from_activity_id");
    }

    const existing = existingLookup[table] ?? {
      ids: new Set<string>(),
      naturalKeys: new Map<string, string>(),
    };

    const outcome: TableRestoreOutcome = {
      table,
      inserted: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      errors: [],
    };

    if (table === "attachments" && (mode === "insert_as_new" || sourceUserMismatch)) {
      outcome.skipped = rows.length;
      warnings.push(
        "Attachment metadata was skipped because storage files belong to a different account or copy mode was selected."
      );
      totalSkipped += outcome.skipped;
      tableOutcomes.push(outcome);
      continue;
    }

    for (const rawRow of rows) {
      const { prepared, sourceId, targetId } = prepareRowForRestore(
        table,
        rawRow,
        user.id,
        mode,
        idMap
      );

      // Verify attachment storage path ownership
      if (table === "attachments") {
        const storagePath =
          typeof prepared.storage_path === "string" ? prepared.storage_path : "";
        if (!storagePath.startsWith(`${user.id}/`)) {
          outcome.skipped += 1;
          continue;
        }
      }

      const nk = getNaturalKeyForRow(table, prepared, idMap);
      const nkMatchId = nk ? existing.naturalKeys.get(nk) : undefined;
      const idMatch =
        table === "profiles" || table === "user_settings"
          ? existing.ids.size > 0
            ? user.id
            : undefined
          : existing.ids.has(targetId)
            ? targetId
            : undefined;

      const existingMatchId = idMatch ?? nkMatchId;

      if (existingMatchId) {
        // Ensure child records map to the existing parent record ID
        idMap.set(sourceId, existingMatchId);

        if (mode === "skip_duplicates" || mode === "insert_as_new") {
          outcome.skipped += 1;
          continue;
        }

        // mode === "merge_update"
        if (table === "task_history") {
          // task_history is immutable/append-only
          outcome.skipped += 1;
          continue;
        }

        const userCol = getUserColumn(table);
        const updatePayload = { ...prepared };
        if (table !== "profiles" && table !== "user_settings") {
          updatePayload.id = existingMatchId;
        }

        const { error } = await supabase
          .from(table)
          .update(updatePayload)
          .eq(table === "user_settings" ? "user_id" : "id", existingMatchId)
          .eq(userCol, user.id);

        if (error) {
          outcome.failed += 1;
          if (outcome.errors.length < 5) {
            outcome.errors.push(error.message);
          }
        } else {
          outcome.updated += 1;
        }
        continue;
      }

      // Insert new record
      const { error } = await supabase.from(table).insert(prepared);

      if (error) {
        outcome.failed += 1;
        if (outcome.errors.length < 5) {
          outcome.errors.push(error.message);
        }
      } else {
        outcome.inserted += 1;
        existing.ids.add(targetId);
        if (nk) {
          existing.naturalKeys.set(nk, targetId);
        }
      }
    }

    totalInserted += outcome.inserted;
    totalUpdated += outcome.updated;
    totalSkipped += outcome.skipped;
    totalFailed += outcome.failed;
    tableOutcomes.push(outcome);
  }

  return {
    success: totalFailed === 0,
    incomplete: totalFailed > 0,
    mode,
    totals: {
      inserted: totalInserted,
      updated: totalUpdated,
      skipped: totalSkipped,
      failed: totalFailed,
    },
    tables: tableOutcomes,
    warnings,
  };
}
