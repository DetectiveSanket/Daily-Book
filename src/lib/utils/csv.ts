import type { BackupRecord, CsvExportModule } from "@/types/backup";

export interface CsvColumn {
  key: string;
  header: string;
}

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/**
 * Formats a value into an RFC 4180 CSV cell with formula-injection protection.
 */
export function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text: string;
  if (typeof value === "string") {
    text = value;
  } else if (typeof value === "number" || typeof value === "boolean") {
    text = String(value);
  } else {
    text = JSON.stringify(value);
  }

  // Mitigate spreadsheet formula injection when opened in Excel/Sheets
  if (text.length > 0 && FORMULA_PREFIXES.includes(text[0])) {
    text = `'${text}`;
  }

  if (
    text.includes(",") ||
    text.includes('"') ||
    text.includes("\n") ||
    text.includes("\r")
  ) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Builds a UTF-8 BOM CSV string from column definitions and rows.
 */
export function buildCsv(
  columns: readonly CsvColumn[],
  rows: readonly BackupRecord[]
): string {
  const headerLine = columns.map((col) => formatCsvCell(col.header)).join(",");
  const dataLines = rows.map((row) =>
    columns.map((col) => formatCsvCell(row[col.key])).join(",")
  );
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

const TASKS_CSV_COLUMNS: readonly CsvColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "description", header: "Description" },
  { key: "category", header: "Category" },
  { key: "priority", header: "Priority" },
  { key: "status", header: "Status" },
  { key: "source", header: "Source" },
  { key: "original_scheduled_date", header: "Original Scheduled Date" },
  { key: "current_scheduled_date", header: "Current Scheduled Date" },
  { key: "due_at", header: "Due At" },
  { key: "completed_at", header: "Completed At" },
  { key: "postponement_count", header: "Postponement Count" },
  { key: "archived_at", header: "Archived At" },
  { key: "created_at", header: "Created At" },
  { key: "updated_at", header: "Updated At" },
];

const END_NOTES_CSV_COLUMNS: readonly CsvColumn[] = [
  { key: "id", header: "ID" },
  { key: "local_date", header: "Local Date" },
  { key: "timezone", header: "Timezone" },
  { key: "title", header: "Title" },
  { key: "slogan", header: "Slogan" },
  { key: "mood", header: "Mood" },
  { key: "day_rating", header: "Day Rating" },
  { key: "lifecycle_status", header: "Lifecycle Status" },
  { key: "overall_summary", header: "Overall Summary" },
  { key: "accomplishments_note", header: "Accomplishments" },
  { key: "pending_note", header: "Pending" },
  { key: "went_well_note", header: "Went Well" },
  { key: "challenges_note", header: "Challenges" },
  { key: "learning_note", header: "Learning Note" },
  { key: "unplanned_note", header: "Unplanned Note" },
  { key: "tomorrow_note", header: "Tomorrow Note" },
  { key: "custom_sections", header: "Custom Sections" },
  { key: "reviewed_at", header: "Reviewed At" },
  { key: "archived_at", header: "Archived At" },
  { key: "created_at", header: "Created At" },
  { key: "updated_at", header: "Updated At" },
];

const LEARNING_CSV_COLUMNS: readonly CsvColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "domain_name", header: "Domain" },
  { key: "category_name", header: "Category" },
  { key: "priority", header: "Priority" },
  { key: "status", header: "Status" },
  { key: "is_recommended", header: "Recommended" },
  { key: "start_date", header: "Start Date" },
  { key: "target_date", header: "Target Date" },
  { key: "completed_at", header: "Completed At" },
  { key: "description", header: "Description" },
  { key: "personal_notes", header: "Personal Notes" },
  { key: "archived_at", header: "Archived At" },
  { key: "created_at", header: "Created At" },
  { key: "updated_at", header: "Updated At" },
];

const INBOX_CSV_COLUMNS: readonly CsvColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "content", header: "Content" },
  { key: "suggested_type", header: "Suggested Type" },
  { key: "status", header: "Status" },
  { key: "priority", header: "Priority" },
  { key: "external_url", header: "External URL" },
  { key: "converted_record_type", header: "Converted Record Type" },
  { key: "converted_record_id", header: "Converted Record ID" },
  { key: "processed_at", header: "Processed At" },
  { key: "archived_at", header: "Archived At" },
  { key: "created_at", header: "Created At" },
  { key: "updated_at", header: "Updated At" },
];

const MILESTONES_CSV_COLUMNS: readonly CsvColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "description", header: "Description" },
  { key: "domain_name", header: "Domain" },
  { key: "category_name", header: "Category" },
  { key: "priority", header: "Priority" },
  { key: "status", header: "Status" },
  { key: "start_date", header: "Start Date" },
  { key: "target_date", header: "Target Date" },
  { key: "completed_at", header: "Completed At" },
  { key: "progress_note", header: "Progress Note" },
  { key: "archived_at", header: "Archived At" },
  { key: "created_at", header: "Created At" },
  { key: "updated_at", header: "Updated At" },
];

export interface CsvBuildContext {
  tasks?: BackupRecord[];
  daily_notes?: BackupRecord[];
  learning_items?: BackupRecord[];
  inbox_items?: BackupRecord[];
  milestones?: BackupRecord[];
  domains?: BackupRecord[];
  categories?: BackupRecord[];
}

function buildNameLookup(rows: readonly BackupRecord[] | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!rows) return map;
  for (const row of rows) {
    if (typeof row.id === "string" && typeof row.name === "string") {
      map.set(row.id, row.name);
    }
  }
  return map;
}

function enrichDomainCategory(
  rows: readonly BackupRecord[],
  domainsMap: Map<string, string>,
  categoriesMap: Map<string, string>
): BackupRecord[] {
  return rows.map((row) => ({
    ...row,
    domain_name:
      typeof row.domain_id === "string" ? (domainsMap.get(row.domain_id) ?? "") : "",
    category_name:
      typeof row.category_id === "string"
        ? (categoriesMap.get(row.category_id) ?? "")
        : "",
  }));
}

export function buildModuleCsv(
  module: CsvExportModule,
  context: CsvBuildContext
): { filenamePrefix: string; csv: string; rowCount: number } {
  const domainsMap = buildNameLookup(context.domains);
  const categoriesMap = buildNameLookup(context.categories);

  switch (module) {
    case "tasks": {
      const rows = context.tasks ?? [];
      return {
        filenamePrefix: "tasks",
        csv: buildCsv(TASKS_CSV_COLUMNS, rows),
        rowCount: rows.length,
      };
    }
    case "end_notes": {
      const rows = context.daily_notes ?? [];
      return {
        filenamePrefix: "end-notes",
        csv: buildCsv(END_NOTES_CSV_COLUMNS, rows),
        rowCount: rows.length,
      };
    }
    case "learning": {
      const rows = enrichDomainCategory(
        context.learning_items ?? [],
        domainsMap,
        categoriesMap
      );
      return {
        filenamePrefix: "learning-items",
        csv: buildCsv(LEARNING_CSV_COLUMNS, rows),
        rowCount: rows.length,
      };
    }
    case "inbox": {
      const rows = context.inbox_items ?? [];
      return {
        filenamePrefix: "inbox-items",
        csv: buildCsv(INBOX_CSV_COLUMNS, rows),
        rowCount: rows.length,
      };
    }
    case "milestones": {
      const rows = enrichDomainCategory(
        context.milestones ?? [],
        domainsMap,
        categoriesMap
      );
      return {
        filenamePrefix: "milestones",
        csv: buildCsv(MILESTONES_CSV_COLUMNS, rows),
        rowCount: rows.length,
      };
    }
  }
}
