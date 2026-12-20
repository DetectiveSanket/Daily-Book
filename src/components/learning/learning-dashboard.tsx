"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  FolderTree,
  GraduationCap,
  LayoutGrid,
  Layers,
  Link2,
  Loader2,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  Wrench,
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createLearningItemAction,
  updateLearningItemAction,
} from "@/lib/actions/learning";
import { cn } from "@/lib/utils";
import {
  buildCategoryTree,
  buildLearningTrendSeries,
  buildRecentLearningActivity,
  computeDomainProgress,
  computeLearningDashboardStats,
  computeLearningStreak,
  flattenCategoryTree,
  getCategoryBreadcrumb,
  getDescendantCategoryIds,
} from "@/lib/utils/learning-metrics";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningJournalEntryRecord,
  LearningPriority,
  LearningReferenceRecord,
  LearningStatus,
  LearningWorkspaceSeed,
} from "@/types/learning";
import {
  getPriorityMeta,
  getStatusMeta,
  LEARNING_PRIORITY_OPTIONS,
  LEARNING_STATUS_OPTIONS,
} from "./learning-constants";
import type { ToolVaultItemRecord } from "@/types/tool-vault";

const learningTabFallback = () => (
  <div className="h-72 w-full animate-pulse rounded-xl bg-muted/40" />
);

const DomainsCategoriesManager = dynamic(
  () =>
    import("./domains-categories-manager").then(
      (mod) => mod.DomainsCategoriesManager
    ),
  { loading: learningTabFallback }
);
const LearningProgressPanel = dynamic(
  () =>
    import("./learning-progress-panel").then(
      (mod) => mod.LearningProgressPanel
    ),
  { loading: learningTabFallback }
);
const ToolVaultTab = dynamic(
  () => import("./tool-vault-tab").then((mod) => mod.ToolVaultTab),
  { loading: learningTabFallback }
);
const ToolVaultDialog = dynamic(
  () => import("./tool-vault-dialog").then((mod) => mod.ToolVaultDialog),
  { ssr: false }
);
const LearningItemDialog = dynamic(
  () => import("./learning-item-dialog").then((mod) => mod.LearningItemDialog),
  { ssr: false }
);
const LearningItemDetailDialog = dynamic(
  () =>
    import("./learning-item-detail-dialog").then(
      (mod) => mod.LearningItemDetailDialog
    ),
  { ssr: false }
);

type LearningTab = "topics" | "vault" | "domains" | "progress";
type ViewMode = "grid" | "grouped";
type SortOption = "updated" | "created" | "priority" | "target_date";

const PRIORITY_RANK: Record<LearningPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function LearningDashboard({
  seed,
  initialItemId = null,
  initialTab = "topics",
  highlightVaultId = null,
}: {
  seed: LearningWorkspaceSeed;
  initialItemId?: string | null;
  initialTab?: LearningTab;
  highlightVaultId?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<LearningTab>(initialTab);
  const [domains, setDomains] = useState<DomainRecord[]>(seed.domains);
  const [categories, setCategories] = useState<CategoryRecord[]>(
    seed.categories
  );
  const [items, setItems] = useState<LearningItemRecord[]>(seed.items);
  const [prevSeedItems, setPrevSeedItems] = useState<LearningItemRecord[]>(
    seed.items
  );
  if (prevSeedItems !== seed.items) {
    setPrevSeedItems(seed.items);
    setItems(seed.items);
  }
  const [journalEntries, setJournalEntries] = useState<
    LearningJournalEntryRecord[]
  >(seed.journalEntries);
  const [references, setReferences] = useState<LearningReferenceRecord[]>(
    seed.references
  );
  const [toolVaultItems, setToolVaultItems] = useState<ToolVaultItemRecord[]>(
    seed.toolVaultItems ?? []
  );
  const [vaultDialogOpen, setVaultDialogOpen] = useState(false);

  // Quick capture
  const [quickTitle, setQuickTitle] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  // Filters & view
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LearningStatus>(
    "all"
  );
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | LearningPriority
  >("all");
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("updated");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // Dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    if (!initialItemId) return null;
    return seed.items.some((i) => i.id === initialItemId)
      ? initialItemId
      : null;
  });

  // Derived metrics
  const stats = useMemo(
    () => computeLearningDashboardStats(items, journalEntries, references),
    [items, journalEntries, references]
  );

  const domainProgress = useMemo(
    () => computeDomainProgress(domains, items),
    [domains, items]
  );

  const streak = useMemo(
    () =>
      computeLearningStreak(
        journalEntries,
        items,
        seed.todayDate,
        seed.timezone
      ),
    [journalEntries, items, seed.todayDate, seed.timezone]
  );

  const recentActivity = useMemo(
    () =>
      buildRecentLearningActivity(
        items,
        journalEntries,
        references,
        domains,
        categories,
        seed.timezone
      ),
    [items, journalEntries, references, domains, categories, seed.timezone]
  );

  const trendData = useMemo(
    () => buildLearningTrendSeries(items, seed.todayDate, seed.timezone, 14),
    [items, seed.todayDate, seed.timezone]
  );

  const domainMap = useMemo(
    () => new Map(domains.map((d) => [d.id, d])),
    [domains]
  );

  const flatFilterCategories = useMemo(() => {
    if (domainFilter === "all" || domainFilter === "unassigned") return [];
    const tree = buildCategoryTree(categories, domainFilter);
    return flattenCategoryTree(tree);
  }, [categories, domainFilter]);

  const journalCountByItem = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of journalEntries) {
      map.set(entry.learningItemId, (map.get(entry.learningItemId) ?? 0) + 1);
    }
    return map;
  }, [journalEntries]);

  const refCountByItem = useMemo(() => {
    const map = new Map<string, number>();
    for (const ref of references) {
      map.set(ref.learningItemId, (map.get(ref.learningItemId) ?? 0) + 1);
    }
    return map;
  }, [references]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allowedCategoryIds =
      categoryFilter !== "all"
        ? getDescendantCategoryIds(categories, categoryFilter)
        : null;

    const list = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter)
        return false;
      if (recommendedOnly && !item.isRecommended) return false;

      if (domainFilter === "unassigned" && item.domainId !== null)
        return false;
      if (
        domainFilter !== "all" &&
        domainFilter !== "unassigned" &&
        item.domainId !== domainFilter
      ) {
        return false;
      }

      if (allowedCategoryIds) {
        if (!item.categoryId || !allowedCategoryIds.has(item.categoryId)) {
          return false;
        }
      }

      if (q) {
        const domainName = item.domainId
          ? domainMap.get(item.domainId)?.name.toLowerCase() ?? ""
          : "";
        const catPath = getCategoryBreadcrumb(categories, item.categoryId)
          .join(" ")
          .toLowerCase();

        const haystack = [
          item.title,
          item.description,
          item.personalNotes,
          domainName,
          catPath,
        ]
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "priority") {
        return (
          PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
          b.updatedAt.localeCompare(a.updatedAt)
        );
      }
      if (sortBy === "created") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === "target_date") {
        if (!a.targetDate && !b.targetDate)
          return b.updatedAt.localeCompare(a.updatedAt);
        if (!a.targetDate) return 1;
        if (!b.targetDate) return -1;
        return a.targetDate.localeCompare(b.targetDate);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return list;
  }, [
    items,
    searchQuery,
    statusFilter,
    priorityFilter,
    recommendedOnly,
    domainFilter,
    categoryFilter,
    categories,
    domainMap,
    sortBy,
  ]);

  const groupedByDomain = useMemo(() => {
    const groups = new Map<
      string,
      { domainName: string; items: LearningItemRecord[] }
    >();

    for (const item of filteredItems) {
      const key = item.domainId ?? "unassigned";
      const domainName = item.domainId
        ? domainMap.get(item.domainId)?.name ?? "Unassigned"
        : "Unassigned";
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, { domainName, items: [item] });
      }
    }

    return Array.from(groups.entries()).map(([key, group]) => ({
      key,
      ...group,
    }));
  }, [filteredItems, domainMap]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setIsQuickAdding(true);
    try {
      const res = await createLearningItemAction({
        title: quickTitle.trim(),
        description: "",
        personalNotes: "",
        domainId:
          domainFilter !== "all" && domainFilter !== "unassigned"
            ? domainFilter
            : null,
        categoryId: categoryFilter !== "all" ? categoryFilter : null,
        priority: "medium",
        status: "in_progress",
        isRecommended: false,
        startDate: "",
        targetDate: "",
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to capture learning topic.");
        return;
      }

      setItems((prev) => [res.data!, ...prev]);
      setQuickTitle("");
      toast.success("Captured learning topic.");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleQuickStatusChange = async (
    item: LearningItemRecord,
    nextStatus: LearningStatus
  ) => {
    const res = await updateLearningItemAction({
      id: item.id,
      status: nextStatus,
    });
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to update status.");
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === item.id ? res.data! : i)));
    toast.success(`Marked as ${getStatusMeta(nextStatus).label}.`);
  };

  const handleQuickPriorityChange = async (
    item: LearningItemRecord,
    nextPriority: LearningPriority
  ) => {
    const res = await updateLearningItemAction({
      id: item.id,
      priority: nextPriority,
    });
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to update priority.");
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === item.id ? res.data! : i)));
  };

  const handleToggleRecommended = async (item: LearningItemRecord) => {
    const res = await updateLearningItemAction({
      id: item.id,
      isRecommended: !item.isRecommended,
    });
    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to update recommendation flag.");
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === item.id ? res.data! : i)));
  };

  const handleSelectDomainFromProgress = (domainId: string | null) => {
    setDomainFilter(domainId ?? "unassigned");
    setCategoryFilter("all");
    setActiveTab("topics");
  };

  const renderItemCard = (item: LearningItemRecord) => {
    const domain = item.domainId ? domainMap.get(item.domainId) : null;
    const catBreadcrumb = getCategoryBreadcrumb(categories, item.categoryId);
    const statusMeta = getStatusMeta(item.status);
    const priorityMeta = getPriorityMeta(item.priority);
    const jCount = journalCountByItem.get(item.id) ?? 0;
    const rCount = refCountByItem.get(item.id) ?? 0;

    return (
      <Card
        key={item.id}
        className="flex flex-col justify-between transition-shadow hover:shadow-md"
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {domain && (
                <Badge variant="outline" className="text-[11px]">
                  {domain.name}
                </Badge>
              )}
              {catBreadcrumb.length > 0 && (
                <Badge variant="secondary" className="text-[11px]">
                  {catBreadcrumb.join(" / ")}
                </Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleToggleRecommended(item)}
              aria-label={
                item.isRecommended
                  ? "Remove recommended flag"
                  : "Mark as recommended"
              }
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted"
            >
              <Star
                className={cn(
                  "h-4 w-4",
                  item.isRecommended && "fill-amber-500 text-amber-500"
                )}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedItemId(item.id)}
            className="mt-1 text-left"
          >
            <CardTitle className="line-clamp-2 text-base hover:text-primary">
              {item.title}
            </CardTitle>
          </button>

          {item.description && (
            <CardDescription className="line-clamp-2 text-xs">
              {item.description}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-3 pt-1">
          {/* Quick Status & Priority controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={`Status for ${item.title}`}
              value={item.status}
              onChange={(e) =>
                handleQuickStatusChange(item, e.target.value as LearningStatus)
              }
              className={cn(
                "h-7 rounded-full border px-2.5 text-xs font-medium outline-none",
                statusMeta.badgeClass
              )}
            >
              {LEARNING_STATUS_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-background text-foreground"
                >
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label={`Priority for ${item.title}`}
              value={item.priority}
              onChange={(e) =>
                handleQuickPriorityChange(
                  item,
                  e.target.value as LearningPriority
                )
              }
              className={cn(
                "h-7 rounded-full border px-2.5 text-xs font-medium outline-none",
                priorityMeta.badgeClass
              )}
            >
              {LEARNING_PRIORITY_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-background text-foreground"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Dates & Counts */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1" title="Journal entries">
                <NotebookPen className="h-3.5 w-3.5" />
                {jCount}
              </span>
              <span className="inline-flex items-center gap-1" title="Resources">
                <Link2 className="h-3.5 w-3.5" />
                {rCount}
              </span>
              {item.targetDate && (
                <span className="inline-flex items-center gap-1" title="Target date">
                  <Calendar className="h-3.5 w-3.5" />
                  {item.targetDate}
                </span>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs font-medium text-primary"
              onClick={() => setSelectedItemId(item.id)}
            >
              Open Workspace
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <GraduationCap className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Learning &amp; Exploring
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize domains and topics, maintain a structured learning journal,
            and track your growth over time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVaultDialogOpen(true)}
            className="gap-1.5"
          >
            <Wrench className="h-4 w-4 text-primary" />
            Save Tool / Repo
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab("domains")}
          >
            <FolderTree className="h-4 w-4" />
            Domains &amp; Categories
          </Button>
          <Button size="sm" onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            New Learning Topic
          </Button>
        </div>
      </div>

      {/* Quick Capture Bar */}
      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardContent className="p-3 sm:p-4">
          <form
            onSubmit={handleQuickCapture}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Sparkles className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-primary" />
              <Input
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Quick capture a learning idea (e.g., Explore Vector Databases, Learn Docker Multi-stage Builds)..."
                className="bg-background pl-9"
              />
            </div>
            <Button
              type="submit"
              disabled={isQuickAdding || !quickTitle.trim()}
              className="shrink-0"
            >
              {isQuickAdding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Quick Capture
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Dashboard KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Topics</span>
              <BookOpen className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.totalItems}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Currently Learning</span>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-primary tabular-nums">
              {stats.inProgressCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Completed</span>
              <CheckCircle2 className="h-4 w-4 text-success" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-success tabular-nums">
              {stats.completedCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Planned / Later</span>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {stats.plannedCount + stats.onHoldCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Recommended</span>
              <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
              {stats.recommendedCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Learning Streak</span>
              <Flame className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {streak.currentStreak}d
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Workspace Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          const nextTab = v as LearningTab;
          setActiveTab(nextTab);
          const url = nextTab === "topics" ? "/learning" : `/learning?tab=${nextTab}`;
          window.history.replaceState(null, "", url);
        }}
        className="space-y-5"
      >
        <TabsList className="grid w-full grid-cols-2 gap-2 sm:inline-flex sm:w-auto sm:gap-3 bg-transparent p-0 group-data-horizontal/tabs:h-auto">
          <TabsTrigger
            value="topics"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="truncate">Topics &amp; Dashboard</span>
          </TabsTrigger>
          <TabsTrigger
            value="vault"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span className="truncate">
              Tool Vault ({toolVaultItems.length})
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="domains"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <FolderTree className="h-4 w-4 shrink-0" />
            <span className="truncate">Domains &amp; Categories ({domains.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="progress"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <TrendingUp className="h-4 w-4 shrink-0" />
            <span className="truncate">Progress &amp; Activity</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: TOPICS & DASHBOARD */}
        <TabsContent value="topics" className="mt-4 space-y-6">
          {/* Filters & Search Bar */}
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topics, descriptions, notes, domains, or categories..."
                    className="pl-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "all" | LearningStatus)
                    }
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm outline-none dark:bg-input/30"
                  >
                    <option value="all">All Statuses</option>
                    {LEARNING_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by priority"
                    value={priorityFilter}
                    onChange={(e) =>
                      setPriorityFilter(
                        e.target.value as "all" | LearningPriority
                      )
                    }
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm outline-none dark:bg-input/30"
                  >
                    <option value="all">All Priorities</option>
                    {LEARNING_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} Priority
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by domain"
                    value={domainFilter}
                    onChange={(e) => {
                      setDomainFilter(e.target.value);
                      setCategoryFilter("all");
                    }}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm outline-none dark:bg-input/30"
                  >
                    <option value="all">All Domains</option>
                    <option value="unassigned">Unassigned</option>
                    {domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>

                  {flatFilterCategories.length > 0 && (
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm outline-none dark:bg-input/30"
                    >
                      <option value="all">All Categories</option>
                      {flatFilterCategories.map(({ category, depth }) => (
                        <option key={category.id} value={category.id}>
                          {"\u00A0\u00A0".repeat(depth)}
                          {depth > 0 ? "↳ " : ""}
                          {category.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <Button
                    type="button"
                    variant={recommendedOnly ? "default" : "outline"}
                    size="sm"
                    onClick={() => setRecommendedOnly((v) => !v)}
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        recommendedOnly && "fill-current"
                      )}
                    />
                    Recommended
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                <span>
                  Showing <strong className="text-foreground">{filteredItems.length}</strong>{" "}
                  of {items.length} learning topics
                </span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Sort learning topics"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none dark:bg-input/30"
                  >
                    <option value="updated">Sort: Recently Updated</option>
                    <option value="created">Sort: Recently Added</option>
                    <option value="priority">Sort: Highest Priority</option>
                    <option value="target_date">Sort: Target Date</option>
                  </select>

                  <div className="flex items-center rounded-md border bg-muted/40 p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "rounded px-2 py-1 text-xs font-medium transition-colors",
                        viewMode === "grid"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <LayoutGrid className="inline h-3.5 w-3.5 mr-1" />
                      Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("grouped")}
                      className={cn(
                        "rounded px-2 py-1 text-xs font-medium transition-colors",
                        viewMode === "grouped"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Layers className="inline h-3.5 w-3.5 mr-1" />
                      By Domain
                    </button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Learning Items List */}
          {filteredItems.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <GraduationCap className="mb-3 h-10 w-10 text-muted-foreground/50" />
                <h3 className="text-base font-semibold">
                  {items.length === 0
                    ? "Start your learning backlog"
                    : "No topics match your filters"}
                </h3>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  {items.length === 0
                    ? "Capture a topic above or click New Learning Topic to organize your learning journey."
                    : "Try clearing one of the filters or search terms."}
                </p>
                {items.length === 0 ? (
                  <Button
                    className="mt-4"
                    onClick={() => setCreateDialogOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                    Add First Learning Topic
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                      setPriorityFilter("all");
                      setRecommendedOnly(false);
                      setDomainFilter("all");
                      setCategoryFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : viewMode === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map(renderItemCard)}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByDomain.map((group) => (
                <div key={group.key} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold">
                      {group.domainName}
                    </h3>
                    <Badge variant="secondary">{group.items.length}</Badge>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {group.items.map(renderItemCard)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: DOMAINS & CATEGORIES */}
        <TabsContent value="domains" className="mt-4">
          <DomainsCategoriesManager
            domains={domains}
            categories={categories}
            items={items}
            onDomainsChange={setDomains}
            onCategoriesChange={setCategories}
          />
        </TabsContent>

        {/* TAB 3: PROGRESS & ACTIVITY */}
        <TabsContent value="progress" className="mt-4 space-y-6">
          <LearningProgressPanel
            stats={stats}
            domainProgress={domainProgress}
            streak={streak}
            recentActivity={recentActivity}
            trendData={trendData}
            onSelectDomainFilter={handleSelectDomainFromProgress}
            onOpenTopic={(id) => setSelectedItemId(id)}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Full Activity Log</CardTitle>
              <CardDescription>
                Chronological feed of learning journal entries, saved
                resources, and topic milestones
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivity.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No activity recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentActivity.map((act) => {
                    const eventMeta =
                      act.type === "journal_entry"
                        ? {
                            label: "Journal Entry",
                            badgeClass:
                              "border-primary/30 bg-primary/10 text-primary",
                            iconBg: "bg-primary/10 text-primary",
                            Icon: NotebookPen,
                          }
                        : act.type === "item_completed"
                          ? {
                              label: "Completed",
                              badgeClass:
                                "border-success/30 bg-success/10 text-success",
                              iconBg: "bg-success/10 text-success",
                              Icon: CheckCircle2,
                            }
                          : act.type === "item_started"
                            ? {
                                label: "In Progress",
                                badgeClass:
                                  "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
                                iconBg:
                                  "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                                Icon: TrendingUp,
                              }
                            : act.type === "reference_added"
                              ? {
                                  label: "Resource Added",
                                  badgeClass:
                                    "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
                                  iconBg:
                                    "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                                  Icon: Link2,
                                }
                              : {
                                  label: "Topic Added",
                                  badgeClass:
                                    "border-border bg-muted text-muted-foreground",
                                  iconBg: "bg-muted text-muted-foreground",
                                  Icon: Plus,
                                };

                    const EventIcon = eventMeta.Icon;

                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setSelectedItemId(act.learningItemId)}
                        className="flex w-full items-start justify-between gap-3 rounded-xl border border-border/60 bg-card/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div
                            className={cn(
                              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                              eventMeta.iconBg
                            )}
                          >
                            <EventIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {act.learningItemTitle}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[11px]",
                                  eventMeta.badgeClass
                                )}
                              >
                                {eventMeta.label}
                              </Badge>
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                              {act.summary}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <Badge variant="outline" className="text-xs">
                            {act.activityDate}
                          </Badge>
                          {(act.domainName || act.categoryPath) && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {[act.domainName, act.categoryPath]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB: TOOL VAULT */}
        <TabsContent value="vault" className="mt-4">
          <ToolVaultTab
            items={toolVaultItems}
            domains={domains}
            categories={categories}
            storageMode={seed.toolVaultStorageMode ?? "table"}
            highlightId={highlightVaultId}
            onItemsChange={setToolVaultItems}
          />
        </TabsContent>
      </Tabs>

      {/* Quick Save Tool / Resource Dialog from Header */}
      {vaultDialogOpen && (
        <ToolVaultDialog
          key={`header-vault-${vaultDialogOpen}`}
          open={vaultDialogOpen}
          domains={domains}
          categories={categories}
          onOpenChange={setVaultDialogOpen}
          onSaved={(saved) => {
            setToolVaultItems((prev) => [saved, ...prev]);
            setActiveTab("vault");
            window.history.replaceState(null, "", "/learning?tab=vault");
          }}
        />
      )}

      {/* Create Topic Dialog */}
      {createDialogOpen && (
        <LearningItemDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          domains={domains}
          categories={categories}
          defaultDomainId={
            domainFilter !== "all" && domainFilter !== "unassigned"
              ? domainFilter
              : null
          }
          defaultCategoryId={categoryFilter !== "all" ? categoryFilter : null}
          onCreated={(created) => setItems((prev) => [created, ...prev])}
          onDomainsSeeded={(newDomains, newCategories) => {
            setDomains((prev) => [...prev, ...newDomains]);
            setCategories((prev) => [...prev, ...newCategories]);
          }}
        />
      )}

      {/* Topic Workspace Detail Dialog */}
      {selectedItem && (
        <LearningItemDetailDialog
          key={selectedItem.id}
          item={selectedItem}
          todayDate={seed.todayDate}
          domains={domains}
          categories={categories}
          journalEntries={journalEntries}
          references={references}
          onClose={() => setSelectedItemId(null)}
          onItemUpdated={(updated) =>
            setItems((prev) =>
              prev.map((i) => (i.id === updated.id ? updated : i))
            )
          }
          onItemDeleted={(deletedId) => {
            setItems((prev) => prev.filter((i) => i.id !== deletedId));
            setJournalEntries((prev) =>
              prev.filter((e) => e.learningItemId !== deletedId)
            );
            setReferences((prev) =>
              prev.filter((r) => r.learningItemId !== deletedId)
            );
          }}
          onJournalSaved={(saved) =>
            setJournalEntries((prev) => {
              const exists = prev.some((e) => e.id === saved.id);
              return exists
                ? prev.map((e) => (e.id === saved.id ? saved : e))
                : [saved, ...prev];
            })
          }
          onJournalDeleted={(entryId) =>
            setJournalEntries((prev) => prev.filter((e) => e.id !== entryId))
          }
          onReferenceSaved={(saved) =>
            setReferences((prev) => {
              const exists = prev.some((r) => r.id === saved.id);
              return exists
                ? prev.map((r) => (r.id === saved.id ? saved : r))
                : [saved, ...prev];
            })
          }
          onReferenceDeleted={(refId) =>
            setReferences((prev) => prev.filter((r) => r.id !== refId))
          }
        />
      )}
    </div>
  );
}
