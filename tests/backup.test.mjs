import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";

const srcRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src"
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const basePath = path.join(srcRoot, specifier.slice(2));
      const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.tsx`,
        path.join(basePath, "index.ts"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { buildModuleCsv, formatCsvCell } = await import("@/lib/utils/csv");
const { createZipArchive, sanitizeZipEntryName } = await import("@/lib/utils/zip");
const {
  backupPayloadSchema,
  exportQuerySchema,
  restoreRequestSchema,
} = await import("@/lib/validations/backup");
const {
  analyzeBackupForRestore,
  buildExistingTableIndex,
  prepareRowForRestore,
  sortSelfReferentialRows,
} = await import("@/lib/utils/backup-restore");

test("formatCsvCell escapes commas, quotes, newlines, and spreadsheet formulas", () => {
  assert.equal(formatCsvCell(null), "");
  assert.equal(formatCsvCell("hello, world"), '"hello, world"');
  assert.equal(formatCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(formatCsvCell("line1\nline2"), '"line1\nline2"');
  assert.equal(formatCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(formatCsvCell("+cmd"), "'+cmd");
});

test("buildModuleCsv exports tasks, end_notes, learning, inbox, and milestones with UTF-8 BOM", () => {
  const domains = [{ id: "dom-1", name: "Engineering" }];
  const categories = [{ id: "cat-1", name: "Systems" }];

  const tasksRes = buildModuleCsv("tasks", {
    tasks: [
      {
        id: "t-1",
        title: "Write tests",
        priority: "high",
        status: "completed",
        postponement_count: 2,
      },
    ],
  });
  assert.ok(tasksRes.csv.startsWith("\uFEFFID,Title,"));
  assert.equal(tasksRes.rowCount, 1);
  assert.ok(tasksRes.csv.includes("Write tests"));

  const notesRes = buildModuleCsv("end_notes", {
    daily_notes: [{ id: "dn-1", local_date: "2026-12-01", mood: "focused" }],
  });
  assert.equal(notesRes.filenamePrefix, "end-notes");
  assert.ok(notesRes.csv.includes("2026-12-01"));

  const learningRes = buildModuleCsv("learning", {
    learning_items: [
      {
        id: "li-1",
        title: "Distributed Systems",
        domain_id: "dom-1",
        category_id: "cat-1",
      },
    ],
    domains,
    categories,
  });
  assert.ok(learningRes.csv.includes("Engineering"));
  assert.ok(learningRes.csv.includes("Systems"));

  const inboxRes = buildModuleCsv("inbox", {
    inbox_items: [{ id: "in-1", title: "Idea: Backup feature", status: "new" }],
  });
  assert.equal(inboxRes.filenamePrefix, "inbox-items");
  assert.ok(inboxRes.csv.includes("Idea: Backup feature"));

  const milestonesRes = buildModuleCsv("milestones", {
    milestones: [
      {
        id: "m-1",
        title: "Launch v1",
        domain_id: "dom-1",
        category_id: "cat-1",
      },
    ],
    domains,
    categories,
  });
  assert.ok(milestonesRes.csv.includes("Launch v1"));
  assert.ok(milestonesRes.csv.includes("Engineering"));
});

test("createZipArchive builds a valid PKZIP archive with DEFLATE and STORE entries", () => {
  const longJson = JSON.stringify({ hello: "world", items: Array(40).fill("data") });
  const binaryAttachment = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  assert.equal(sanitizeZipEntryName("/../../etc/passwd"), "etc/passwd");

  const zip = createZipArchive([
    { name: "backup.json", data: longJson, compress: true },
    { name: "attachments/photo.png", data: binaryAttachment, compress: false },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // EOCD signature PK\x05\x06 at end
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  // Total entries = 2
  assert.equal(view.getUint16(zip.length - 12, true), 2);

  // Extract first entry payload and verify decompression
  const nameLen = view.getUint16(26, true);
  const method = view.getUint16(8, true);
  const compressedSize = view.getUint32(18, true);
  const payloadStart = 30 + nameLen;
  const payload = zip.slice(payloadStart, payloadStart + compressedSize);
  const decoded =
    method === 8
      ? new TextDecoder().decode(inflateRawSync(payload))
      : new TextDecoder().decode(payload);
  assert.equal(decoded, longJson);
});

test("backupPayloadSchema and exportQuerySchema validate inputs and reject invalid versions/apps", () => {
  const validBackup = {
    meta: {
      app: "personal-growth-os",
      version: "1.0.0",
      exportedAt: "2026-12-02T07:00:00.000Z",
      userId: "user-123",
      userEmail: "user@example.com",
      modules: ["tasks"],
      counts: { tasks: 1 },
      incomplete: false,
      warnings: [],
    },
    data: {
      tasks: [{ id: "task-1", user_id: "user-123", title: "Test task" }],
    },
  };

  assert.equal(backupPayloadSchema.safeParse(validBackup).success, true);

  const wrongApp = {
    ...validBackup,
    meta: { ...validBackup.meta, app: "other-app" },
  };
  assert.equal(backupPayloadSchema.safeParse(wrongApp).success, false);

  const unsupportedVersion = {
    ...validBackup,
    meta: { ...validBackup.meta, version: "2.0.0" },
  };
  assert.equal(backupPayloadSchema.safeParse(unsupportedVersion).success, false);

  const queryRes = exportQuerySchema.safeParse({
    format: "zip",
    modules: "tasks,end_notes",
    includeAttachments: "true",
  });
  assert.equal(queryRes.success, true);
  if (queryRes.success) {
    assert.deepEqual(queryRes.data.modules, ["tasks", "end_notes"]);
    assert.equal(queryRes.data.includeAttachments, true);
  }

  const restoreReq = restoreRequestSchema.safeParse({
    backup: validBackup,
    mode: "skip_duplicates",
    selectedModules: ["tasks"],
  });
  assert.equal(restoreReq.success, true);
});

test("analyzeBackupForRestore detects ID and natural-key duplicates and user mismatches", () => {
  const backup = {
    meta: {
      app: "personal-growth-os",
      version: "1.0.0",
      exportedAt: "2026-12-02T07:00:00.000Z",
      userId: "other-user",
      userEmail: "other@example.com",
      modules: ["tasks", "end_notes"],
      counts: { tasks: 2, daily_notes: 2 },
      incomplete: true,
      warnings: ["Attachment X missing"],
    },
    data: {
      tasks: [
        { id: "task-existing", title: "Existing" },
        { id: "task-new", title: "Brand New" },
      ],
      daily_notes: [
        // Different ID, same local_date -> natural key duplicate!
        { id: "dn-from-backup", local_date: "2026-12-01", title: "Dec 1" },
        { id: "dn-new", local_date: "2026-12-02", title: "Dec 2" },
      ],
    },
  };

  const existingLookup = {
    tasks: buildExistingTableIndex("tasks", [{ id: "task-existing" }]),
    daily_notes: buildExistingTableIndex("daily_notes", [
      { id: "dn-existing-db", local_date: "2026-12-01" },
    ]),
  };

  const preview = analyzeBackupForRestore(backup, "auth-user-1", existingLookup);
  assert.equal(preview.meta.sourceUserMismatch, true);
  assert.equal(preview.meta.incomplete, true);
  assert.equal(preview.totalRecords, 4);
  assert.equal(preview.totalDuplicates, 2);
  assert.equal(preview.totalNew, 2);
  assert.ok(preview.meta.warnings.length >= 3);
});

test("prepareRowForRestore enforces authenticated user_id and preserves relationships in insert_as_new mode", () => {
  const idMap = new Map();
  const targetUserId = "auth-user-999";

  const { prepared: domainRow, targetId: newDomainId } = prepareRowForRestore(
    "domains",
    { id: "old-dom-1", user_id: "attacker-id", name: "Health" },
    targetUserId,
    "insert_as_new",
    idMap
  );
  assert.equal(domainRow.user_id, targetUserId);
  assert.notEqual(newDomainId, "old-dom-1");

  const { prepared: catRow, targetId: newCatId } = prepareRowForRestore(
    "categories",
    {
      id: "old-cat-1",
      user_id: "attacker-id",
      domain_id: "old-dom-1",
      name: "Fitness",
    },
    targetUserId,
    "insert_as_new",
    idMap
  );
  assert.equal(catRow.user_id, targetUserId);
  assert.equal(catRow.domain_id, newDomainId);
  assert.notEqual(newCatId, "old-cat-1");

  const { prepared: itemRow } = prepareRowForRestore(
    "learning_items",
    {
      id: "old-li-1",
      user_id: "attacker-id",
      domain_id: "old-dom-1",
      category_id: "old-cat-1",
      title: "Mobility",
    },
    targetUserId,
    "insert_as_new",
    idMap
  );
  assert.equal(itemRow.user_id, targetUserId);
  assert.equal(itemRow.domain_id, newDomainId);
  assert.equal(itemRow.category_id, newCatId);
});

test("sortSelfReferentialRows orders parent categories before children", () => {
  const sorted = sortSelfReferentialRows(
    [
      { id: "child", parent_category_id: "parent", name: "Child" },
      { id: "grandchild", parent_category_id: "child", name: "Grandchild" },
      { id: "parent", parent_category_id: null, name: "Parent" },
    ],
    "parent_category_id"
  );

  assert.deepEqual(
    sorted.map((r) => r.id),
    ["parent", "child", "grandchild"]
  );
});
