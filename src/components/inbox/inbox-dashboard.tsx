"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNow, isAfter, subDays } from "date-fns";
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  Layers,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  archiveInboxItemAction,
  deleteInboxItemAction,
  markInboxItemProcessedAction,
  reopenInboxItemAction,
  unarchiveInboxItemAction,
} from "@/lib/actions/inbox";
import { cn } from "@/lib/utils";
import type {
  InboxConvertedRecordType,
  InboxDashboardSeed,
  InboxItemPriority,
  InboxItemRecord,
  InboxItemType,
} from "@/types/inbox";
import {
  INBOX_PRIORITY_META,
  INBOX_STATUS_META,
  INBOX_TYPE_MAP,
  INBOX_TYPE_OPTIONS,
} from "./inbox-constants";
import dynamic from "next/dynamic";
import type { InboxConvertMode } from "./inbox-convert-dialog";
import { useQuickCapture } from "./quick-capture-provider";

const InboxConvertDialog = dynamic(
  () =>
    import("./inbox-convert-dialog").then((mod) => mod.InboxConvertDialog),
  { ssr: false }
);
const InboxItemEditDialog = dynamic(
  () =>
    import("./inbox-item-edit-dialog").then((mod) => mod.InboxItemEditDialog),
  { ssr: false }
);

type InboxViewTab = "unprocessed" | "all" | "recent" | "by_type" | "archived";
type DateFilter = "all" | "today" | "7d" | "30d";
type PriorityFilter = "all" | InboxItemPriority | "none";
type TypeFilter = "all" | InboxItemType;

function getConvertedBadgeInfo(type: InboxConvertedRecordType | null): {
  label: string;
  href: string;
} | null {
  if (!type) return null;
  switch (type) {
    case "task":
      return { label: "Converted to Task", href: "/home" };
    case "learning_item":
      return { label: "Converted to Learning", href: "/learning" };
    case "daily_activity":
    case "daily_note":
      return { label: "Added to END Note", href: "/end-note" };
    case "milestone":
      return { label: "Converted to Milestone", href: "/milestones" };
    default:
      return null;
  }
}

export function InboxDashboard({
  seed,
  initialItemId = null,
}: {
  seed: InboxDashboardSeed;
  initialItemId?: string | null;
}) {
  const { openQuickCapture, subscribeCaptured, setUnprocessedCount } =
    useQuickCapture();

  const initialMatchedItem = initialItemId
    ? seed.items.find((i) => i.id === initialItemId) ?? null
    : null;

  const [items, setItems] = useState<InboxItemRecord[]>(seed.items);
  const [activeTab, setActiveTab] = useState<InboxViewTab>(() => {
    if (!initialMatchedItem) return "unprocessed";
    if (
      initialMatchedItem.status === "archived" ||
      initialMatchedItem.archivedAt
    ) {
      return "archived";
    }
    if (initialMatchedItem.status === "processed") {
      return "all";
    }
    return "unprocessed";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");

  const [editingItem, setEditingItem] = useState<InboxItemRecord | null>(
    initialMatchedItem
  );
  const [convertState, setConvertState] = useState<{
    item: InboxItemRecord | null;
    mode: InboxConvertMode;
  }>({ item: null, mode: null });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync newly captured items from the global Quick Capture modal
  useEffect(() => {
    return subscribeCaptured((captured) => {
      setItems((prev) => {
        if (prev.some((i) => i.id === captured.id)) return prev;
        return [captured, ...prev];
      });
    });
  }, [subscribeCaptured]);

  // Keep global unprocessed badge in sync with local state
  const counts = useMemo(() => {
    let unprocessed = 0;
    let processed = 0;
    let archived = 0;
    const sevenDaysAgo = subDays(new Date(), 7);
    let recent = 0;

    for (const item of items) {
      if (item.status === "archived" || item.archivedAt) {
        archived += 1;
      } else {
        if (item.status === "new") unprocessed += 1;
        if (item.status === "processed") processed += 1;
        if (isAfter(new Date(item.createdAt), sevenDaysAgo)) {
          recent += 1;
        }
      }
    }

    return {
      unprocessed,
      processed,
      archived,
      recent,
      activeTotal: unprocessed + processed,
    };
  }, [items]);

  useEffect(() => {
    setUnprocessedCount(counts.unprocessed);
  }, [counts.unprocessed, setUnprocessedCount]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    const sevenDaysAgo = subDays(now, 7);
    const thirtyDaysAgo = subDays(now, 30);

    return items.filter((item) => {
      const isArchived = item.status === "archived" || Boolean(item.archivedAt);

      if (activeTab === "unprocessed" && (isArchived || item.status !== "new"))
        return false;
      if (activeTab === "all" && isArchived) return false;
      if (activeTab === "by_type" && isArchived) return false;
      if (activeTab === "archived" && !isArchived) return false;
      if (
        activeTab === "recent" &&
        (isArchived || !isAfter(new Date(item.createdAt), sevenDaysAgo))
      ) {
        return false;
      }

      if (typeFilter !== "all" && item.suggestedType !== typeFilter)
        return false;

      if (priorityFilter === "none" && item.priority !== null) return false;
      if (
        priorityFilter !== "all" &&
        priorityFilter !== "none" &&
        item.priority !== priorityFilter
      ) {
        return false;
      }

      if (dateFilter !== "all") {
        const created = new Date(item.createdAt);
        if (dateFilter === "today") {
          if (format(created, "yyyy-MM-dd") !== seed.todayDate) return false;
        } else if (dateFilter === "7d") {
          if (!isAfter(created, sevenDaysAgo)) return false;
        } else if (dateFilter === "30d") {
          if (!isAfter(created, thirtyDaysAgo)) return false;
        }
      }

      if (q) {
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesContent = item.content.toLowerCase().includes(q);
        const matchesUrl = (item.externalUrl ?? "").toLowerCase().includes(q);
        if (!matchesTitle && !matchesContent && !matchesUrl) return false;
      }

      return true;
    });
  }, [
    items,
    activeTab,
    typeFilter,
    priorityFilter,
    dateFilter,
    searchQuery,
    seed.todayDate,
  ]);

  const groupedByType = useMemo(() => {
    const groups = new Map<InboxItemType, InboxItemRecord[]>();
    for (const opt of INBOX_TYPE_OPTIONS) {
      groups.set(opt.value, []);
    }
    for (const item of filteredItems) {
      const list = groups.get(item.suggestedType) ?? [];
      list.push(item);
      groups.set(item.suggestedType, list);
    }
    return INBOX_TYPE_OPTIONS.map((opt) => ({
      meta: opt,
      items: groups.get(opt.value) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filteredItems]);

  function replaceItem(updated: InboxItemRecord) {
    setItems((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  async function handleMarkProcessed(item: InboxItemRecord) {
    setBusyId(item.id);
    const res = await markInboxItemProcessedAction(item.id);
    setBusyId(null);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Could not mark item as processed.");
      return;
    }
    replaceItem({ ...res.data, attachments: item.attachments });
    toast.success("Marked as processed");
  }

  async function handleReopen(item: InboxItemRecord) {
    setBusyId(item.id);
    const res = await reopenInboxItemAction(item.id);
    setBusyId(null);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Could not reopen item.");
      return;
    }
    replaceItem({ ...res.data, attachments: item.attachments });
    toast.success("Moved back to Unprocessed");
  }

  async function handleArchive(item: InboxItemRecord) {
    setBusyId(item.id);
    const res = await archiveInboxItemAction(item.id);
    setBusyId(null);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Could not archive item.");
      return;
    }
    replaceItem({ ...res.data, attachments: item.attachments });
    toast.success("Item archived");
  }

  async function handleUnarchive(item: InboxItemRecord) {
    setBusyId(item.id);
    const res = await unarchiveInboxItemAction(item.id);
    setBusyId(null);
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Could not restore item.");
      return;
    }
    replaceItem({ ...res.data, attachments: item.attachments });
    toast.success("Item restored from archive");
  }

  async function handleDelete(item: InboxItemRecord) {
    setBusyId(item.id);
    const res = await deleteInboxItemAction(item.id);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (!res.success) {
      toast.error(res.error ?? "Could not delete item.");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    toast.success("Inbox item deleted");
  }

  function renderItemCard(item: InboxItemRecord) {
    const typeMeta = INBOX_TYPE_MAP[item.suggestedType];
    const TypeIcon = typeMeta.icon;
    const statusMeta = INBOX_STATUS_META[item.status];
    const priorityMeta = item.priority
      ? INBOX_PRIORITY_META[item.priority]
      : null;
    const convertedInfo = getConvertedBadgeInfo(item.convertedRecordType);
    const isArchived = item.status === "archived" || Boolean(item.archivedAt);
    const isBusy = busyId === item.id;

    const alreadyTask =
      item.convertedRecordType === "task" && Boolean(item.convertedRecordId);
    const alreadyLearning =
      item.convertedRecordType === "learning_item" &&
      Boolean(item.convertedRecordId);
    const alreadyEndNote =
      (item.convertedRecordType === "daily_note" ||
        item.convertedRecordType === "daily_activity") &&
      Boolean(item.convertedRecordId);

    return (
      <Card
        key={item.id}
        className={cn(
          "border-border shadow-2xs transition-colors",
          isArchived && "opacity-80"
        )}
      >
        <CardContent className="p-4 sm:p-5 space-y-3">
          {/* Top metadata row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn("gap-1 text-[11px] font-medium", typeMeta.badgeClass)}
              >
                <TypeIcon className="h-3 w-3" />
                {typeMeta.shortLabel}
              </Badge>

              {priorityMeta && (
                <Badge
                  variant="outline"
                  className={cn("gap-1 text-[11px]", priorityMeta.badgeClass)}
                >
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", priorityMeta.dotClass)}
                  />
                  {priorityMeta.label}
                </Badge>
              )}

              <Badge
                variant="outline"
                className={cn("text-[11px]", statusMeta.badgeClass)}
              >
                {statusMeta.label}
              </Badge>

              {convertedInfo && (
                <Link
                  href={convertedInfo.href}
                  className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/8 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/15 transition-colors"
                >
                  <span>{convertedInfo.label}</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </Link>
              )}
            </div>

            <span
              className="flex items-center gap-1 text-xs text-muted-foreground"
              title={format(new Date(item.createdAt), "PPpp")}
            >
              <Clock className="h-3 w-3" />
              {format(new Date(item.createdAt), "MMM d, h:mm a")}
              <span className="hidden sm:inline">
                ({formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })})
              </span>
            </span>
          </div>

          {/* Title & Description */}
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold leading-snug text-foreground">
              {item.title}
            </h3>
            {item.content && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {item.content}
              </p>
            )}
          </div>

          {/* External URL & Attachments */}
          {(item.externalUrl || item.attachments.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {item.externalUrl && (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-primary hover:bg-muted transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span className="truncate max-w-[260px] sm:max-w-sm">
                    {item.externalUrl}
                  </span>
                </a>
              )}

              {item.attachments.map((att) => (
                <a
                  key={att.id}
                  href={att.signedUrl ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs text-foreground hover:border-primary/40 transition-colors"
                >
                  {att.mimeType.startsWith("image/") ? (
                    <ImageIcon className="h-3 w-3 text-primary" />
                  ) : (
                    <FileText className="h-3 w-3 text-primary" />
                  )}
                  <span className="truncate max-w-[180px]">{att.fileName}</span>
                </a>
              ))}
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            {/* Conversion Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              {!isArchived && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy || alreadyTask}
                    onClick={() => setConvertState({ item, mode: "task" })}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <CheckSquare className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    {alreadyTask ? "Task Created" : "To Task"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy || alreadyLearning}
                    onClick={() => setConvertState({ item, mode: "learning" })}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {alreadyLearning ? "In Learning" : "To Learning"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy || alreadyEndNote}
                    onClick={() => setConvertState({ item, mode: "end_note" })}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <NotebookPen className="h-3.5 w-3.5 text-primary" />
                    {alreadyEndNote ? "In END Note" : "To END Note"}
                  </Button>
                </>
              )}
            </div>

            {/* Triage & Management Actions */}
            <div className="flex flex-wrap items-center gap-1">
              {!isArchived && item.status === "new" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleMarkProcessed(item)}
                  className="h-7 gap-1 text-xs text-success hover:text-success"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mark Processed</span>
                </Button>
              )}

              {!isArchived && item.status === "processed" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleReopen(item)}
                  className="h-7 gap-1 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reopen</span>
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => setEditingItem(item)}
                className="h-7 gap-1 text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </Button>

              {!isArchived ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleArchive(item)}
                  className="h-7 gap-1 text-xs text-muted-foreground"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Archive</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleUnarchive(item)}
                  className="h-7 gap-1 text-xs"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </Button>
              )}

              {confirmDeleteId === item.id ? (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleDelete(item)}
                    className="h-7 px-2 text-xs"
                  >
                    Confirm
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-7 px-2 text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => setConfirmDeleteId(item.id)}
                  aria-label="Delete item"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Quick Capture &amp; Inbox
            </h2>
            {counts.unprocessed > 0 && (
              <Badge variant="default" className="tabular-nums">
                {counts.unprocessed} unprocessed
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Capture thoughts, tasks, links, and learning topics first — organize
            or convert them when ready.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => openQuickCapture()}
          className="gap-1.5 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Quick Capture
        </Button>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Unprocessed
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-primary">
              {counts.unprocessed}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Processed
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-success">
              {counts.processed}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Last 7 Days
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {counts.recent}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Archived
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-muted-foreground">
              {counts.archived}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* View Tabs & Filters */}
      <Card className="border-border shadow-2xs">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as InboxViewTab)}
            >
              <TabsList className="flex flex-wrap h-auto group-data-horizontal/tabs:h-auto w-full justify-start gap-2 bg-transparent p-0">
                <TabsTrigger
                  value="unprocessed"
                  className="h-auto flex-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-primary/50 data-active:bg-primary/12 data-active:text-primary data-active:shadow-xs dark:data-active:border-primary/50 dark:data-active:bg-primary/15 dark:data-active:text-primary"
                >
                  <span>Unprocessed</span>
                  <span className="ml-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {counts.unprocessed}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="all"
                  className="h-auto flex-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-primary/50 data-active:bg-primary/12 data-active:text-primary data-active:shadow-xs dark:data-active:border-primary/50 dark:data-active:bg-primary/15 dark:data-active:text-primary"
                >
                  <span>All</span>
                  <span className="ml-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {counts.activeTotal}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="recent"
                  className="h-auto flex-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-primary/50 data-active:bg-primary/12 data-active:text-primary data-active:shadow-xs dark:data-active:border-primary/50 dark:data-active:bg-primary/15 dark:data-active:text-primary"
                >
                  <span>Recent</span>
                  <span className="ml-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {counts.recent}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="by_type"
                  className="h-auto flex-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-primary/50 data-active:bg-primary/12 data-active:text-primary data-active:shadow-xs dark:data-active:border-primary/50 dark:data-active:bg-primary/15 dark:data-active:text-primary"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>By Type</span>
                </TabsTrigger>
                <TabsTrigger
                  value="archived"
                  className="h-auto flex-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-primary/50 data-active:bg-primary/12 data-active:text-primary data-active:shadow-xs dark:data-active:border-primary/50 dark:data-active:bg-primary/15 dark:data-active:text-primary"
                >
                  <span>Archived</span>
                  <span className="ml-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {counts.archived}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Search & Dropdown Filters */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_150px_150px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, details, or URL..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All types</option>
              {INBOX_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as PriorityFilter)
              }
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
              <option value="none">No priority</option>
            </select>

            <select
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">Any date</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
        </CardHeader>
      </Card>

      {/* Items List */}
      {!seed.persistenceReady && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="p-4 text-sm text-warning">
            Supabase is not configured or the inbox table is unreachable. Connect
            your Supabase environment to persist captures.
          </CardContent>
        </Card>
      )}

      {filteredItems.length === 0 ? (
        <Card className="border-dashed border-border">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Inbox className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold">
              {activeTab === "unprocessed" && counts.unprocessed === 0
                ? "Inbox Zero — everything is triaged"
                : "No matching inbox items"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {searchQuery ||
              typeFilter !== "all" ||
              priorityFilter !== "all" ||
              dateFilter !== "all"
                ? "Try clearing your search or filters to see more items."
                : "Press C anytime or click Quick Capture to save a thought, task, link, or learning topic."}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => openQuickCapture()}
              className="mt-4 gap-1.5"
            >
              <Sparkles className="h-4 w-4" />
              Capture something
            </Button>
          </CardContent>
        </Card>
      ) : activeTab === "by_type" ? (
        <div className="space-y-6">
          {groupedByType.map(({ meta, items: groupItems }) => {
            const GroupIcon = meta.icon;
            return (
              <section key={meta.value} className="space-y-3">
                <div className="flex items-center gap-2">
                  <GroupIcon className={cn("h-4 w-4", meta.accentClass)} />
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    {meta.label}
                  </h3>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {groupItems.length}
                  </Badge>
                </div>
                <div className="space-y-3">{groupItems.map(renderItemCard)}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">{filteredItems.map(renderItemCard)}</div>
      )}

      {/* Edit Dialog */}
      {editingItem && (
        <InboxItemEditDialog
          key={editingItem.id}
          item={editingItem}
          open={Boolean(editingItem)}
          onOpenChange={(open) => {
            if (!open) setEditingItem(null);
          }}
          onUpdated={replaceItem}
        />
      )}

      {/* Convert Dialog */}
      {convertState.item && convertState.mode && (
        <InboxConvertDialog
          key={`${convertState.item.id}-${convertState.mode}`}
          item={convertState.item}
          mode={convertState.mode}
          todayDate={seed.todayDate}
          domains={seed.domains}
          onOpenChange={(open) => {
            if (!open) setConvertState({ item: null, mode: null });
          }}
          onConverted={replaceItem}
        />
      )}
    </div>
  );
}
