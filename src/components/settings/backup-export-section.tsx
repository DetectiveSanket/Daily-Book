"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  Download,
  FileJson,
  FileSpreadsheet,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BACKUP_MODULES,
  BACKUP_MODULE_KEYS,
  type AttachmentExportSummary,
  type BackupModuleKey,
  type BackupPreviewResult,
  type CompleteBackupPayload,
  type CsvExportModule,
  type RestoreMode,
  type RestoreResult,
} from "@/types/backup";

interface ExportStatusState {
  phase: "idle" | "exporting" | "success" | "incomplete" | "error";
  progress: number;
  message: string;
  warnings: string[];
  attachmentSummary?: AttachmentExportSummary | null;
  downloadUrl?: string;
  downloadFilename?: string;
}

const CSV_MODULE_ITEMS: ReadonlyArray<{
  key: CsvExportModule;
  label: string;
  description: string;
}> = [
  {
    key: "tasks",
    label: "Tasks",
    description: "Scheduled dates, priorities, status, and postponement counts.",
  },
  {
    key: "end_notes",
    label: "END Notes",
    description: "Daily reflections, mood, ratings, and custom sections.",
  },
  {
    key: "learning",
    label: "Learning Items",
    description: "Topics, domains, categories, notes, and progress.",
  },
  {
    key: "inbox",
    label: "Inbox Items",
    description: "Quick-capture entries, types, and conversion status.",
  },
  {
    key: "milestones",
    label: "Milestones",
    description: "Milestones, target dates, domains, and progress notes.",
  },
];

const RESTORE_MODE_OPTIONS: ReadonlyArray<{
  value: RestoreMode;
  label: string;
  description: string;
  badge?: string;
}> = [
  {
    value: "skip_duplicates",
    label: "Skip Duplicates",
    badge: "Recommended",
    description:
      "Only imports new records. Existing records are never overwritten, and child relationships link to existing parents.",
  },
  {
    value: "merge_update",
    label: "Merge & Update",
    description:
      "Explicitly updates matching existing records with values from the backup and inserts new records.",
  },
  {
    value: "insert_as_new",
    label: "Import as New Copies",
    description:
      "Generates fresh IDs for imported records while preserving relationships between them.",
  },
];

function formatDateTime(iso: string | null, timezone: string): string {
  if (!iso) return "Never";
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timezone || "UTC",
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

function triggerBrowserDownload(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function parseFilenameFromHeader(
  contentDisposition: string | null,
  fallback: string
): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1] ?? fallback;
}

export function BackupExportSection({
  initialLastBackupAt,
  timezone,
}: {
  initialLastBackupAt: string | null;
  timezone: string;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(
    initialLastBackupAt
  );
  const [selectedModules, setSelectedModules] = useState<BackupModuleKey[]>([
    ...BACKUP_MODULE_KEYS,
  ]);
  const [includeAttachmentsZip, setIncludeAttachmentsZip] = useState(true);
  const [exportStatus, setExportStatus] = useState<ExportStatusState>({
    phase: "idle",
    progress: 0,
    message: "",
    warnings: [],
  });
  const [activeCsvExport, setActiveCsvExport] = useState<CsvExportModule | null>(
    null
  );

  // Import & Restore state
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] =
    useState<CompleteBackupPayload | null>(null);
  const [preview, setPreview] = useState<BackupPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [restoreMode, setRestoreMode] =
    useState<RestoreMode>("skip_duplicates");
  const [restoreModules, setRestoreModules] = useState<BackupModuleKey[]>([]);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (exportStatus.downloadUrl) {
        URL.revokeObjectURL(exportStatus.downloadUrl);
      }
    };
  }, [exportStatus.downloadUrl]);

  const allModulesSelected =
    selectedModules.length === BACKUP_MODULE_KEYS.length;

  function toggleModule(key: BackupModuleKey) {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  function toggleAllModules() {
    setSelectedModules(allModulesSelected ? [] : [...BACKUP_MODULE_KEYS]);
  }

  async function handleCompleteExport(format: "json" | "zip") {
    if (selectedModules.length === 0) {
      toast.error("Select at least one module to export.");
      return;
    }

    if (exportStatus.downloadUrl) {
      URL.revokeObjectURL(exportStatus.downloadUrl);
    }

    setExportStatus({
      phase: "exporting",
      progress: 25,
      message:
        format === "zip"
          ? "Gathering records and attachment files..."
          : "Gathering your Personal Growth OS records...",
      warnings: [],
    });

    try {
      const params = new URLSearchParams();
      params.set("format", format);
      params.set(
        "modules",
        allModulesSelected ? "all" : selectedModules.join(",")
      );
      if (format === "zip") {
        params.set(
          "includeAttachments",
          includeAttachmentsZip && selectedModules.includes("attachments")
            ? "true"
            : "false"
        );
      }

      const response = await fetch(`/api/backup/export?${params.toString()}`, {
        method: "GET",
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(
          errBody?.error ?? `Export failed with status ${response.status}`
        );
      }

      setExportStatus((prev) => ({
        ...prev,
        progress: 75,
        message: "Finalizing downloadable archive...",
      }));

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const fallbackName = `personal-growth-os-backup.${format}`;
      const filename = parseFilenameFromHeader(
        response.headers.get("Content-Disposition"),
        fallbackName
      );

      const isIncomplete =
        response.headers.get("X-Backup-Incomplete") === "true";
      const exportedAt = response.headers.get("X-Backup-Exported-At");

      let warnings: string[] = [];
      const rawWarnings = response.headers.get("X-Backup-Warnings");
      if (rawWarnings) {
        try {
          warnings = JSON.parse(decodeURIComponent(rawWarnings));
        } catch {
          warnings = [];
        }
      }

      let attachmentSummary: AttachmentExportSummary | null = null;
      const rawSummary = response.headers.get("X-Backup-Attachment-Summary");
      if (rawSummary) {
        try {
          attachmentSummary = JSON.parse(decodeURIComponent(rawSummary));
        } catch {
          attachmentSummary = null;
        }
      }

      triggerBrowserDownload(downloadUrl, filename);

      if (!isIncomplete && exportedAt) {
        setLastBackupAt(exportedAt);
      }

      setExportStatus({
        phase: isIncomplete ? "incomplete" : "success",
        progress: 100,
        message: isIncomplete
          ? `Downloaded ${filename} with warnings — some items could not be exported.`
          : `Successfully exported ${filename}.`,
        warnings,
        attachmentSummary,
        downloadUrl,
        downloadFilename: filename,
      });

      if (isIncomplete) {
        toast.warning("Backup downloaded, but some items were incomplete.");
      } else {
        toast.success(`Downloaded ${filename}`);
      }
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to export backup.";
      setExportStatus({
        phase: "error",
        progress: 0,
        message: msg,
        warnings: [],
      });
      toast.error(msg);
    }
  }

  async function handleCsvExport(csvModule: CsvExportModule) {
    setActiveCsvExport(csvModule);
    try {
      const params = new URLSearchParams({
        format: "csv",
        csvModule,
      });
      const response = await fetch(`/api/backup/export?${params.toString()}`, {
        method: "GET",
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.error ?? "CSV export failed.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const filename = parseFilenameFromHeader(
        response.headers.get("Content-Disposition"),
        `personal-growth-os-${csvModule}.csv`
      );
      const isIncomplete =
        response.headers.get("X-Backup-Incomplete") === "true";

      triggerBrowserDownload(url, filename);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      if (isIncomplete) {
        toast.warning(`Exported ${filename}, but some records failed to load.`);
      } else {
        setLastBackupAt(new Date().toISOString());
        toast.success(`Exported ${filename}`);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to export CSV."
      );
    } finally {
      setActiveCsvExport(null);
    }
  }

  async function handleBackupFileSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFilename(file.name);
    setParsedBackup(null);
    setPreview(null);
    setPreviewError(null);
    setRestoreResult(null);

    if (file.size > 50 * 1024 * 1024) {
      setPreviewError("Backup file exceeds the 50 MB upload limit.");
      return;
    }

    setIsValidating(true);
    try {
      const text = await file.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error("The selected file is not valid JSON.");
      }

      const response = await fetch("/api/backup/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error ?? "Invalid backup file.");
      }

      const previewData = body as BackupPreviewResult;
      setParsedBackup(json as CompleteBackupPayload);
      setPreview(previewData);
      setRestoreModules(previewData.availableModules);
      toast.success("Backup validated! Review the preview below.");
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Unable to validate backup file.";
      setPreviewError(msg);
      toast.error(msg);
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function toggleRestoreModule(key: BackupModuleKey) {
    setRestoreModules((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  async function handleExecuteRestore() {
    if (!parsedBackup || restoreModules.length === 0) {
      toast.error("Select at least one module to restore.");
      return;
    }

    setIsRestoring(true);
    setRestoreResult(null);

    try {
      const response = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          backup: parsedBackup,
          mode: restoreMode,
          selectedModules: restoreModules,
        }),
      });

      const body = (await response.json()) as RestoreResult & { error?: string };
      if (!response.ok && response.status !== 207) {
        throw new Error(body?.error ?? "Restore failed.");
      }

      setRestoreResult(body);

      if (body.incomplete || body.totals.failed > 0) {
        toast.warning(
          `Restore finished with ${body.totals.failed} error(s). ${body.totals.inserted} inserted, ${body.totals.updated} updated, ${body.totals.skipped} skipped.`
        );
      } else {
        toast.success(
          `Restore complete: ${body.totals.inserted} inserted, ${body.totals.updated} updated, ${body.totals.skipped} skipped.`
        );
      }

      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to restore backup."
      );
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <section id="backup-export" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Backup &amp; Export
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Export your complete Personal Growth OS data, download individual
            CSVs, or safely restore from a previous JSON backup.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-surface px-3.5 py-2 text-xs">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Last successful export:</span>
          <span className="font-medium text-foreground">
            {formatDateTime(lastBackupAt, timezone)}
          </span>
        </div>
      </div>

      <Tabs defaultValue="export" className="space-y-4">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="export" className="gap-1.5 px-3">
            <Download className="h-3.5 w-3.5" />
            Export &amp; Backup
          </TabsTrigger>
          <TabsTrigger value="restore" className="gap-1.5 px-3">
            <Upload className="h-3.5 w-3.5" />
            Import &amp; Restore
          </TabsTrigger>
        </TabsList>

        <TabsContent value="export" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            {/* Complete Backup Card */}
            <Card className="border-border/80 bg-surface">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <DatabaseBackup className="h-4 w-4 text-primary" />
                      Complete &amp; Selective Backup
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Includes tasks, recurrence rules, postponement history,
                      END Notes, learning, milestones, inbox, reminders, aim of
                      the year, and settings.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={toggleAllModules}
                    disabled={exportStatus.phase === "exporting"}
                  >
                    {allModulesSelected ? "Clear All" : "Select All"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {BACKUP_MODULES.map((mod) => {
                    const checked = selectedModules.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                          checked
                            ? "border-primary/40 bg-primary/5"
                            : "border-border/70 bg-background/50 hover:bg-background/80"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleModule(mod.key)}
                          disabled={exportStatus.phase === "exporting"}
                          className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground">
                            {mod.label}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                            {mod.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <Separator />

                <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-background/50 p-3.5">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-foreground">
                        Include uploaded attachment files in ZIP
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Bundles private diary photos, learning PDFs, and profile
                        avatar alongside JSON &amp; CSVs.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={includeAttachmentsZip}
                      onChange={(e) =>
                        setIncludeAttachmentsZip(e.target.checked)
                      }
                      disabled={
                        exportStatus.phase === "exporting" ||
                        !selectedModules.includes("attachments")
                      }
                      className="h-4 w-4 rounded border-border accent-primary"
                    />
                  </label>
                </div>

                {/* Progress & Status */}
                {exportStatus.phase !== "idle" && (
                  <div
                    className={`space-y-2.5 rounded-xl border p-3.5 text-xs ${
                      exportStatus.phase === "error"
                        ? "border-destructive/40 bg-destructive/10 text-destructive"
                        : exportStatus.phase === "incomplete"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : exportStatus.phase === "success"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-border bg-background/70 text-foreground"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium">
                        {exportStatus.phase === "exporting" && (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        )}
                        {exportStatus.phase === "success" && (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        {exportStatus.phase === "incomplete" && (
                          <AlertTriangle className="h-4 w-4" />
                        )}
                        {exportStatus.phase === "error" && (
                          <XCircle className="h-4 w-4" />
                        )}
                        <span>{exportStatus.message}</span>
                      </div>

                      {exportStatus.downloadUrl &&
                        exportStatus.downloadFilename && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 shrink-0 text-xs"
                            onClick={() =>
                              triggerBrowserDownload(
                                exportStatus.downloadUrl!,
                                exportStatus.downloadFilename!
                              )
                            }
                          >
                            <Download className="mr-1.5 h-3 w-3" />
                            Download Again
                          </Button>
                        )}
                    </div>

                    {exportStatus.phase === "exporting" && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${exportStatus.progress}%` }}
                        />
                      </div>
                    )}

                    {exportStatus.attachmentSummary && (
                      <p className="text-[11px] opacity-90">
                        Attachments: {exportStatus.attachmentSummary.included} of{" "}
                        {exportStatus.attachmentSummary.total} file(s) included
                        {exportStatus.attachmentSummary.failed > 0
                          ? ` (${exportStatus.attachmentSummary.failed} failed)`
                          : "."}
                      </p>
                    )}

                    {exportStatus.warnings.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                        {exportStatus.warnings.map((warning, idx) => (
                          <li key={idx}>{warning}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    type="button"
                    onClick={() => handleCompleteExport("json")}
                    disabled={
                      exportStatus.phase === "exporting" ||
                      selectedModules.length === 0
                    }
                    className="flex-1"
                  >
                    {exportStatus.phase === "exporting" ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <FileJson className="mr-2 h-4 w-4" />
                    )}
                    {allModulesSelected
                      ? "Export Complete JSON"
                      : `Export Selected JSON (${selectedModules.length})`}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleCompleteExport("zip")}
                    disabled={
                      exportStatus.phase === "exporting" ||
                      selectedModules.length === 0
                    }
                    className="flex-1"
                  >
                    {exportStatus.phase === "exporting" ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Archive className="mr-2 h-4 w-4" />
                    )}
                    Download ZIP Bundle
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Individual CSV Exports Card */}
            <Card className="border-border/80 bg-surface">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileSpreadsheet className="h-4 w-4 text-primary" />
                  Individual CSV Exports
                </CardTitle>
                <CardDescription>
                  Download spreadsheet-ready UTF-8 CSV files for individual
                  modules.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {CSV_MODULE_ITEMS.map((item) => {
                  const isLoading = activeCsvExport === item.key;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={activeCsvExport !== null}
                        onClick={() => handleCsvExport(item.key)}
                        className="shrink-0"
                      >
                        {isLoading ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        CSV
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="restore" className="space-y-6">
          <Card className="border-border/80 bg-surface">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileUp className="h-4 w-4 text-primary" />
                Restore from JSON Backup
              </CardTitle>
              <CardDescription>
                Upload a previously exported Personal Growth OS JSON backup.
                We&apos;ll validate its structure, detect duplicates, and let
                you preview everything before making any changes.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Upload Area */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-background/50 p-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {isValidating ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {uploadedFilename
                      ? `Selected: ${uploadedFilename}`
                      : "Choose a Personal Growth OS .json backup file"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Only JSON files generated by Personal Growth OS (v1.x) are
                    accepted. Max 50 MB.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleBackupFileSelected}
                />

                <Button
                  type="button"
                  variant="outline"
                  disabled={isValidating || isRestoring}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isValidating ? "Validating..." : "Select Backup File"}
                </Button>
              </div>

              {previewError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-medium">Backup validation failed</p>
                    <p className="mt-0.5">{previewError}</p>
                  </div>
                </div>
              )}

              {/* Preview & Safe Restore Controls */}
              {preview && parsedBackup && (
                <div className="space-y-5">
                  <Separator />

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                      <p className="text-[11px] text-muted-foreground">
                        Exported Date
                      </p>
                      <p className="mt-1 text-xs font-medium text-foreground">
                        {formatDateTime(preview.meta.exportedAt, timezone)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                      <p className="text-[11px] text-muted-foreground">
                        Backup Version
                      </p>
                      <p className="mt-1 text-xs font-medium text-foreground">
                        v{preview.meta.version}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                      <p className="text-[11px] text-muted-foreground">
                        New Records
                      </p>
                      <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {preview.totalNew} of {preview.totalRecords}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                      <p className="text-[11px] text-muted-foreground">
                        Duplicates Detected
                      </p>
                      <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {preview.totalDuplicates}
                      </p>
                    </div>
                  </div>

                  {preview.meta.warnings.length > 0 && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <ul className="list-disc space-y-1 pl-4">
                        {preview.meta.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Per-Module Preview */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Data Preview &amp; Module Selection
                    </p>
                    {preview.modules.length === 0 ? (
                      <p className="rounded-xl border border-border/70 bg-background/50 p-4 text-xs text-muted-foreground">
                        This backup file contains no records to restore.
                      </p>
                    ) : (
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {preview.modules.map((mod) => {
                          const checked = restoreModules.includes(mod.module);
                          return (
                            <label
                              key={mod.module}
                              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                                checked
                                  ? "border-primary/40 bg-primary/5"
                                  : "border-border/70 bg-background/50"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleRestoreModule(mod.module)
                                  }
                                  disabled={isRestoring}
                                  className="h-4 w-4 rounded border-border accent-primary"
                                />
                                <div>
                                  <p className="text-xs font-medium text-foreground">
                                    {mod.label}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {mod.totalInBackup} record(s)
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="secondary" className="text-[10px]">
                                  {mod.newCount} new
                                </Badge>
                                {mod.duplicateCount > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {mod.duplicateCount} dup
                                  </Badge>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Safe Restore Mode Options */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Duplicate Handling &amp; Restore Mode
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {RESTORE_MODE_OPTIONS.map((option) => {
                        const active = restoreMode === option.value;
                        return (
                          <label
                            key={option.value}
                            className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border p-3 transition-colors ${
                              active
                                ? "border-primary bg-primary/5"
                                : "border-border/70 bg-background/50 hover:bg-background/80"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name="restoreMode"
                                  value={option.value}
                                  checked={active}
                                  onChange={() => setRestoreMode(option.value)}
                                  disabled={isRestoring}
                                  className="h-3.5 w-3.5 accent-primary"
                                />
                                <span className="text-xs font-medium text-foreground">
                                  {option.label}
                                </span>
                              </div>
                              {option.badge && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px]"
                                >
                                  {option.badge}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                              {option.description}
                            </p>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={isRestoring}
                      onClick={() => {
                        setParsedBackup(null);
                        setPreview(null);
                        setUploadedFilename(null);
                        setRestoreResult(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      disabled={
                        isRestoring ||
                        restoreModules.length === 0 ||
                        preview.totalRecords === 0
                      }
                      onClick={handleExecuteRestore}
                    >
                      {isRestoring ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="mr-2 h-4 w-4" />
                      )}
                      {isRestoring
                        ? "Restoring Data..."
                        : `Restore Selected (${restoreModules.length} module${restoreModules.length === 1 ? "" : "s"})`}
                    </Button>
                  </div>
                </div>
              )}

              {/* Restore Outcome */}
              {restoreResult && (
                <div
                  className={`space-y-3 rounded-xl border p-4 text-xs ${
                    restoreResult.incomplete
                      ? "border-amber-500/40 bg-amber-500/10"
                      : "border-emerald-500/40 bg-emerald-500/10"
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    {restoreResult.incomplete ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>
                      {restoreResult.incomplete
                        ? "Restore completed with some errors"
                        : "Restore completed successfully"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] text-foreground">
                    <span>Inserted: {restoreResult.totals.inserted}</span>
                    <span>Updated: {restoreResult.totals.updated}</span>
                    <span>Skipped: {restoreResult.totals.skipped}</span>
                    <span>Failed: {restoreResult.totals.failed}</span>
                  </div>

                  {restoreResult.warnings.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-amber-800 dark:text-amber-300">
                      {restoreResult.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  )}

                  {restoreResult.tables.some((t) => t.errors.length > 0) && (
                    <div className="space-y-1 text-[11px] text-destructive">
                      {restoreResult.tables
                        .filter((t) => t.errors.length > 0)
                        .map((t) => (
                          <div key={t.table}>
                            <strong>{t.table}:</strong> {t.errors.join("; ")}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}
