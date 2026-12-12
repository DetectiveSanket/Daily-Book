"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  Bot,
  Boxes,
  Check,
  ChevronDown,
  Code2,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  LayoutGrid,
  Lightbulb,
  List,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Wrench,
  X,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  createToolVaultItemAction,
  deleteToolVaultItemAction,
  updateToolVaultItemAction,
} from "@/lib/actions/tool-vault";
import { cn } from "@/lib/utils";
import {
  extractHostnameFromUrl,
  filterToolVaultItems,
} from "@/lib/utils/tool-vault";
import type { CategoryRecord, DomainRecord } from "@/types/learning";
import {
  TOOL_VAULT_KINDS,
  TOOL_VAULT_KIND_LABELS,
  TOOL_VAULT_PRICING_LABELS,
  TOOL_VAULT_PRICING_OPTIONS,
  TOOL_VAULT_TRY_STATUSES,
  TOOL_VAULT_TRY_STATUS_LABELS,
  type ToolVaultItemRecord,
  type ToolVaultKind,
  type ToolVaultPricing,
  type ToolVaultTryStatus,
} from "@/types/tool-vault";
import { ToolVaultDialog } from "./tool-vault-dialog";

const KIND_META: Record<
  ToolVaultKind,
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  tool: {
    icon: Wrench,
    badgeClass: "border-primary/30 bg-primary/10 text-primary",
  },
  github_repo: {
    icon: Code2,
    badgeClass:
      "border-violet-500/35 bg-violet-500/12 text-violet-600 dark:text-violet-400",
  },
  website: {
    icon: Globe,
    badgeClass: "border-sky-500/35 bg-sky-500/12 text-sky-600 dark:text-sky-400",
  },
  channel: {
    icon: Tv,
    badgeClass:
      "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-400",
  },
  library: {
    icon: Package,
    badgeClass:
      "border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-400",
  },
  ai_model: {
    icon: Bot,
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  },
  other: {
    icon: Boxes,
    badgeClass: "border-border bg-muted text-muted-foreground",
  },
};

const PRICING_BADGE_CLASS: Record<ToolVaultPricing, string> = {
  open_source: "border-success/40 bg-success/10 text-success",
  free: "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  freemium: "border-primary/30 bg-primary/10 text-primary",
  paid: "border-warning/35 bg-warning/10 text-warning",
};

const TRY_STATUS_STYLE: Record<ToolVaultTryStatus, string> = {
  saved: "border-border bg-muted/60 text-foreground",
  tried: "border-primary/40 bg-primary/10 text-primary",
  using: "border-success/40 bg-success/15 text-success",
};

function formatShortSavedDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d, yyyy");
  } catch {
    return "";
  }
}

export function ToolVaultTab({
  items,
  domains,
  categories,
  storageMode,
  highlightId = null,
  onItemsChange,
}: {
  items: ToolVaultItemRecord[];
  domains: DomainRecord[];
  categories: CategoryRecord[];
  storageMode: "table" | "metadata_fallback" | "demo";
  highlightId?: string | null;
  onItemsChange: (updater: (prev: ToolVaultItemRecord[]) => ToolVaultItemRecord[]) => void;
}) {
  // Frictionless 1-line Quick Add state
  const [quickName, setQuickName] = useState("");
  const [quickDesc, setQuickDesc] = useState("");
  const [quickKind, setQuickKind] = useState<"auto" | ToolVaultKind>("auto");
  const [quickUrl, setQuickUrl] = useState("");
  const [isQuickSaving, setIsQuickSaving] = useState(false);

  // Filters & view mode
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | ToolVaultKind>("all");
  const [pricingFilter, setPricingFilter] = useState<"all" | ToolVaultPricing>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | ToolVaultTryStatus>(
    "all"
  );
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "compact">("cards");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ToolVaultItemRecord | null>(
    null
  );

  const domainNameById = useMemo(
    () => new Map(domains.map((d) => [d.id, d.name])),
    [domains]
  );

  const countsByKind = useMemo(() => {
    const map: Record<string, number> = { all: items.length };
    for (const k of TOOL_VAULT_KINDS) {
      map[k] = 0;
    }
    for (const item of items) {
      map[item.resourceKind] = (map[item.resourceKind] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const starredCount = useMemo(
    () => items.filter((i) => i.isFavorite).length,
    [items]
  );

  const filteredItems = useMemo(
    () =>
      filterToolVaultItems(
        items,
        {
          query: searchQuery,
          kind: kindFilter,
          pricing: pricingFilter,
          tryStatus: statusFilter,
          favoritesOnly,
          tag: activeTag,
        },
        domainNameById
      ),
    [
      items,
      searchQuery,
      kindFilter,
      pricingFilter,
      statusFilter,
      favoritesOnly,
      activeTag,
      domainNameById,
    ]
  );

  const hasFilters = Boolean(
    searchQuery.trim() ||
      kindFilter !== "all" ||
      pricingFilter !== "all" ||
      statusFilter !== "all" ||
      favoritesOnly ||
      activeTag
  );

  function clearFilters() {
    setSearchQuery("");
    setKindFilter("all");
    setPricingFilter("all");
    setStatusFilter("all");
    setFavoritesOnly(false);
    setActiveTag(null);
  }

  async function handleQuickAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quickName.trim() || !quickDesc.trim()) {
      toast.error("Enter a name and brief description to save.");
      return;
    }

    setIsQuickSaving(true);
    const res = await createToolVaultItemAction({
      name: quickName.trim(),
      description: quickDesc.trim(),
      resourceKind: quickKind === "auto" ? undefined : quickKind,
      url: quickUrl.trim() || null,
    });
    setIsQuickSaving(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Unable to save resource.");
      return;
    }

    onItemsChange((prev) => [res.data!, ...prev]);
    setQuickName("");
    setQuickDesc("");
    setQuickKind("auto");
    setQuickUrl("");
    toast.success(`Saved "${res.data.name}" to Tool Vault`);
  }

  async function handleToggleFavorite(item: ToolVaultItemRecord) {
    const nextFav = !item.isFavorite;
    onItemsChange((prev) =>
      prev.map((curr) =>
        curr.id === item.id ? { ...curr, isFavorite: nextFav } : curr
      )
    );

    const res = await updateToolVaultItemAction({
      id: item.id,
      isFavorite: nextFav,
    });

    if (!res.success) {
      onItemsChange((prev) =>
        prev.map((curr) =>
          curr.id === item.id ? { ...curr, isFavorite: item.isFavorite } : curr
        )
      );
      toast.error(res.error ?? "Unable to update favorite status.");
    }
  }

  async function handleChangeResourceKind(
    item: ToolVaultItemRecord,
    nextKind: ToolVaultKind
  ) {
    const prevKind = item.resourceKind;
    onItemsChange((prev) =>
      prev.map((curr) =>
        curr.id === item.id ? { ...curr, resourceKind: nextKind } : curr
      )
    );

    const res = await updateToolVaultItemAction({
      id: item.id,
      resourceKind: nextKind,
    });

    if (!res.success) {
      onItemsChange((prev) =>
        prev.map((curr) =>
          curr.id === item.id ? { ...curr, resourceKind: prevKind } : curr
        )
      );
      toast.error(res.error ?? "Unable to update type.");
    } else {
      toast.success(`Changed type to ${TOOL_VAULT_KIND_LABELS[nextKind]}`);
    }
  }

  async function handleChangeTryStatus(
    item: ToolVaultItemRecord,
    nextStatus: ToolVaultTryStatus
  ) {
    const prevStatus = item.tryStatus;
    onItemsChange((prev) =>
      prev.map((curr) =>
        curr.id === item.id ? { ...curr, tryStatus: nextStatus } : curr
      )
    );

    const res = await updateToolVaultItemAction({
      id: item.id,
      tryStatus: nextStatus,
    });

    if (!res.success) {
      onItemsChange((prev) =>
        prev.map((curr) =>
          curr.id === item.id ? { ...curr, tryStatus: prevStatus } : curr
        )
      );
      toast.error(res.error ?? "Unable to update status.");
    }
  }

  async function handleDelete(item: ToolVaultItemRecord) {
    const snapshot = items;
    onItemsChange((prev) => prev.filter((curr) => curr.id !== item.id));

    const res = await deleteToolVaultItemAction(item.id);
    if (!res.success) {
      onItemsChange(() => snapshot);
      toast.error(res.error ?? "Unable to remove item.");
    } else {
      toast.success(`Removed "${item.name}"`);
    }
  }

  async function handleCopyUrl(item: ToolVaultItemRecord) {
    if (!item.url) return;
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
      toast.success("Copied link to clipboard");
    } catch {
      toast.error("Could not copy URL");
    }
  }

  return (
    <div className="space-y-5">
      {/* Quick-Save Bar */}
      <Card className="border-primary/25 bg-primary/[0.02] shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Compass className="h-4 w-4 text-primary" />
                Tech &amp; Tool Vault ({items.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Save any software, open-source GitHub repo, website, AI
                platform, or YouTube channel so a quick scroll brings it right
                back when you need it in the future.
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingItem(null);
                setDialogOpen(true);
              }}
              className="gap-1.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Add with Use Cases &amp; Tags
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <form
            onSubmit={handleQuickAdd}
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(150px,0.85fr)_minmax(210px,1.45fr)_170px_minmax(145px,0.85fr)_auto]"
          >
            <Input
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Name * (e.g., Omniwise)"
              disabled={isQuickSaving || storageMode === "demo"}
              required
            />
            <Input
              value={quickDesc}
              onChange={(e) => setQuickDesc(e.target.value)}
              placeholder="What it is / does * (e.g., Open-source voice cloning repo)"
              disabled={isQuickSaving || storageMode === "demo"}
              required
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Select resource type"
                disabled={isQuickSaving || storageMode === "demo"}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <span className="flex items-center gap-1.5 truncate">
                  {quickKind === "auto" ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>Type: Auto-detect</span>
                    </>
                  ) : (
                    <>
                      {(() => {
                        const SelectedIcon = KIND_META[quickKind].icon;
                        return (
                          <SelectedIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                        );
                      })()}
                      <span className="truncate">
                        {TOOL_VAULT_KIND_LABELS[quickKind]}
                      </span>
                    </>
                  )}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                sideOffset={5}
                className="w-52 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
              >
                <DropdownMenuItem
                  onClick={() => setQuickKind("auto")}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                    quickKind === "auto" && "bg-accent/70 text-accent-foreground font-semibold"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>Auto-detect</span>
                  </span>
                  {quickKind === "auto" && (
                    <Check className="h-3.5 w-3.5 text-primary" />
                  )}
                </DropdownMenuItem>
                {TOOL_VAULT_KINDS.map((k) => {
                  const OptionIcon = KIND_META[k].icon;
                  const selected = quickKind === k;
                  return (
                    <DropdownMenuItem
                      key={k}
                      onClick={() => setQuickKind(k)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                        selected && "bg-accent/70 text-accent-foreground font-semibold"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <OptionIcon className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{TOOL_VAULT_KIND_LABELS[k]}</span>
                      </span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
            <Input
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="URL (optional, e.g. github.com/...)"
              disabled={isQuickSaving || storageMode === "demo"}
            />
            <Button
              type="submit"
              disabled={
                isQuickSaving ||
                !quickName.trim() ||
                !quickDesc.trim() ||
                storageMode === "demo"
              }
              className="gap-1.5"
            >
              {isQuickSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Save
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Fast Scannable Category Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="xs"
          variant={kindFilter === "all" && !favoritesOnly ? "default" : "outline"}
          onClick={() => {
            setKindFilter("all");
            setFavoritesOnly(false);
          }}
        >
          All ({items.length})
        </Button>

        <Button
          type="button"
          size="xs"
          variant={favoritesOnly ? "default" : "outline"}
          onClick={() => setFavoritesOnly((v) => !v)}
          className="gap-1"
        >
          <Star
            className={cn(
              "h-3 w-3",
              favoritesOnly ? "fill-current" : "text-amber-500"
            )}
          />
          Starred ({starredCount})
        </Button>

        {TOOL_VAULT_KINDS.map((kind) => {
          const count = countsByKind[kind] ?? 0;
          if (count === 0 && kind === "other") return null;
          const Icon = KIND_META[kind].icon;
          const active = kindFilter === kind;
          return (
            <Button
              key={kind}
              type="button"
              size="xs"
              variant={active ? "default" : "outline"}
              onClick={() =>
                setKindFilter((prev) => (prev === kind ? "all" : kind))
              }
              className="gap-1.5"
            >
              <Icon className="h-3 w-3" />
              {TOOL_VAULT_KIND_LABELS[kind]} ({count})
            </Button>
          );
        })}
      </div>

      {/* Search, Secondary Filters & Compact/Card Toggle */}
      <Card className="border-border/80 shadow-2xs">
        <CardContent className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Scroll or search by name, description, use case, tag, or URL..."
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by pricing"
            value={pricingFilter}
            onChange={(e) =>
              setPricingFilter(e.target.value as "all" | ToolVaultPricing)
            }
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">All pricing / licenses</option>
            {TOOL_VAULT_PRICING_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {TOOL_VAULT_PRICING_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | ToolVaultTryStatus)
            }
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">All statuses</option>
            {TOOL_VAULT_TRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TOOL_VAULT_TRY_STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
            <Button
              type="button"
              size="xs"
              variant={viewMode === "cards" ? "secondary" : "ghost"}
              onClick={() => setViewMode("cards")}
              title="Detailed Cards"
              className="h-7 gap-1 px-2"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </Button>
            <Button
              type="button"
              size="xs"
              variant={viewMode === "compact" ? "secondary" : "ghost"}
              onClick={() => setViewMode("compact")}
              title="Compact Fast-Scroll List"
              className="h-7 gap-1 px-2"
            >
              <List className="h-3.5 w-3.5" />
              Compact
            </Button>
          </div>

          {activeTag && (
            <Badge variant="secondary" className="gap-1 text-xs">
              #{activeTag}
              <button
                type="button"
                aria-label="Remove tag filter"
                onClick={() => setActiveTag(null)}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={clearFilters}
              className="gap-1 text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Vault Items Display */}
      {filteredItems.length === 0 ? (
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="flex flex-col items-center justify-center gap-2.5 p-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-foreground">
              {hasFilters
                ? "No saved tools or resources match your filters"
                : "Your Tech & Tool Vault is empty"}
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              {hasFilters
                ? "Try clearing your search or type filters."
                : "Whenever you discover an interesting GitHub repo, AI tool, software, website, or channel (like Omniwise or Wise Studio), drop its name and description above so you never forget it."}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "compact" ? (
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="divide-y divide-border p-0">
            {filteredItems.map((item) => {
              const kindMeta = KIND_META[item.resourceKind];
              const KindIcon = kindMeta.icon;
              const hostname = extractHostnameFromUrl(item.url);
              const isHighlighted = Boolean(highlightId && highlightId === item.id);

              return (
                <div
                  key={item.id}
                  className={cn(
                    "flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between",
                    isHighlighted && "bg-primary/8"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(item)}
                        aria-label="Toggle star"
                        className="text-muted-foreground hover:text-amber-500"
                      >
                        <Star
                          className={cn(
                            "h-3.5 w-3.5",
                            item.isFavorite && "fill-amber-500 text-amber-500"
                          )}
                        />
                      </button>
                      <span className="font-semibold text-sm text-foreground">
                        {item.name}
                      </span>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Change type for ${item.name}`}
                          className={cn(
                            "inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border px-2 text-[10px] font-medium outline-none transition-colors hover:opacity-85",
                            kindMeta.badgeClass
                          )}
                        >
                          <KindIcon className="h-2.5 w-2.5" />
                          <span>{TOOL_VAULT_KIND_LABELS[item.resourceKind]}</span>
                          <ChevronDown className="h-2.5 w-2.5 opacity-70" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="start"
                          sideOffset={4}
                          className="w-48 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
                        >
                          {TOOL_VAULT_KINDS.map((k) => {
                            const OptionIcon = KIND_META[k].icon;
                            const selected = item.resourceKind === k;
                            return (
                              <DropdownMenuItem
                                key={k}
                                onClick={() => {
                                  if (k !== item.resourceKind) {
                                    void handleChangeResourceKind(item, k);
                                  }
                                }}
                                className={cn(
                                  "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                                  selected &&
                                    "bg-accent/70 text-accent-foreground font-semibold"
                                )}
                              >
                                <span className="flex items-center gap-2">
                                  <OptionIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span>{TOOL_VAULT_KIND_LABELS[k]}</span>
                                </span>
                                {selected && (
                                  <Check className="h-3.5 w-3.5 text-primary" />
                                )}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      {item.pricing && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "h-5 px-1.5 text-[10px]",
                            PRICING_BADGE_CLASS[item.pricing]
                          )}
                        >
                          {TOOL_VAULT_PRICING_LABELS[item.pricing]}
                        </Badge>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          {hostname ?? "Open link"}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.description}
                      {item.useCases ? ` — Use case: ${item.useCases}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      aria-label={`Status for ${item.name}`}
                      value={item.tryStatus}
                      onChange={(e) =>
                        void handleChangeTryStatus(
                          item,
                          e.target.value as ToolVaultTryStatus
                        )
                      }
                      className={cn(
                        "h-7 rounded-md border px-2 text-[11px] font-medium outline-none cursor-pointer",
                        TRY_STATUS_STYLE[item.tryStatus]
                      )}
                    >
                      {TOOL_VAULT_TRY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {TOOL_VAULT_TRY_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setEditingItem(item);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void handleDelete(item)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const kindMeta = KIND_META[item.resourceKind];
            const KindIcon = kindMeta.icon;
            const hostname = extractHostnameFromUrl(item.url);
            const domainName = item.domainId
              ? domainNameById.get(item.domainId)
              : null;
            const isHighlighted = Boolean(highlightId && highlightId === item.id);

            return (
              <Card
                key={item.id}
                className={cn(
                  "border-border/80 shadow-2xs transition-all hover:border-primary/40",
                  isHighlighted &&
                    "ring-2 ring-primary ring-offset-2 ring-offset-background"
                )}
              >
                <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                  <div className="space-y-2.5">
                    {/* Top Row: Badges + Star + Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Change type for ${item.name}`}
                            title="Click to change type"
                            className={cn(
                              "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium outline-none transition-colors hover:opacity-85",
                              kindMeta.badgeClass
                            )}
                          >
                            <KindIcon className="h-3 w-3" />
                            <span>{TOOL_VAULT_KIND_LABELS[item.resourceKind]}</span>
                            <ChevronDown className="h-3 w-3 opacity-70" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="start"
                            sideOffset={4}
                            className="w-48 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
                          >
                            {TOOL_VAULT_KINDS.map((k) => {
                              const OptionIcon = KIND_META[k].icon;
                              const selected = item.resourceKind === k;
                              return (
                                <DropdownMenuItem
                                  key={k}
                                  onClick={() => {
                                    if (k !== item.resourceKind) {
                                      void handleChangeResourceKind(item, k);
                                    }
                                  }}
                                  className={cn(
                                    "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                                    selected &&
                                      "bg-accent/70 text-accent-foreground font-semibold"
                                  )}
                                >
                                  <span className="flex items-center gap-2">
                                    <OptionIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span>{TOOL_VAULT_KIND_LABELS[k]}</span>
                                  </span>
                                  {selected && (
                                    <Check className="h-3.5 w-3.5 text-primary" />
                                  )}
                                </DropdownMenuItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                        {item.pricing && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 px-2 text-[10px]",
                              PRICING_BADGE_CLASS[item.pricing]
                            )}
                          >
                            {TOOL_VAULT_PRICING_LABELS[item.pricing]}
                          </Badge>
                        )}
                        {domainName && (
                          <Badge
                            variant="secondary"
                            className="h-5 px-2 text-[10px] font-normal"
                          >
                            {domainName}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Status for ${item.name}`}
                            className={cn(
                              "inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium outline-none transition-colors",
                              TRY_STATUS_STYLE[item.tryStatus]
                            )}
                          >
                            <span>{TOOL_VAULT_TRY_STATUS_LABELS[item.tryStatus]}</span>
                            <ChevronDown className="h-3 w-3 opacity-70" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            sideOffset={4}
                            className="w-44 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
                          >
                            {TOOL_VAULT_TRY_STATUSES.map((s) => {
                              const selected = item.tryStatus === s;
                              return (
                                <DropdownMenuItem
                                  key={s}
                                  onClick={() => {
                                    if (s !== item.tryStatus) {
                                      void handleChangeTryStatus(item, s);
                                    }
                                  }}
                                  className={cn(
                                    "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                                    selected &&
                                      "bg-accent/70 text-accent-foreground font-semibold"
                                  )}
                                >
                                  <span>{TOOL_VAULT_TRY_STATUS_LABELS[s]}</span>
                                  {selected && (
                                    <Check className="h-3.5 w-3.5 text-primary" />
                                  )}
                                </DropdownMenuItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => void handleToggleFavorite(item)}
                          title={
                            item.isFavorite
                              ? "Remove from starred"
                              : "Star for quick recall"
                          }
                          className={cn(
                            "h-7 w-7",
                            item.isFavorite
                              ? "text-amber-500"
                              : "text-muted-foreground hover:text-amber-500"
                          )}
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              item.isFavorite && "fill-current"
                            )}
                          />
                        </Button>
                      </div>
                    </div>

                    {/* Title & URL */}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold tracking-tight text-foreground">
                          {item.name}
                        </h3>
                        {item.url && (
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
                            >
                              <span className="max-w-[170px] truncate">
                                {hostname ?? "Visit"}
                              </span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopyUrl(item)}
                              title="Copy URL"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              {copiedId === item.id ? (
                                <Check className="h-3 w-3 text-success" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>

                    {/* Future Use Cases Callout */}
                    {item.useCases && (
                      <div className="rounded-xl border border-border/70 bg-muted/35 px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                          Use cases:
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {item.useCases}
                        </span>
                      </div>
                    )}

                    {/* Tags */}
                    {item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setActiveTag((prev) =>
                                prev === tag ? null : tag
                              )
                            }
                            className={cn(
                              "rounded-md border px-1.5 py-0.5 text-[11px] transition-colors",
                              activeTag === tag
                                ? "border-primary bg-primary/15 text-primary font-medium"
                                : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            )}
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer: Source + Saved Date + Edit/Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>Saved {formatShortSavedDate(item.createdAt)}</span>
                      {item.discoveredFrom && (
                        <span>&middot; via {item.discoveredFrom}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Edit details"
                        onClick={() => {
                          setEditingItem(item);
                          setDialogOpen(true);
                        }}
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Remove from vault"
                        onClick={() => void handleDelete(item)}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ToolVaultDialog
        key={
          editingItem
            ? `vault-edit-${editingItem.id}`
            : `vault-new-${dialogOpen}`
        }
        open={dialogOpen}
        item={editingItem}
        initialDraft={
          !editingItem
            ? {
                name: quickName,
                description: quickDesc,
                url: quickUrl,
              }
            : undefined
        }
        domains={domains}
        categories={categories}
        onOpenChange={(next) => {
          setDialogOpen(next);
          if (!next) setEditingItem(null);
        }}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            onItemsChange((prev) =>
              prev.map((curr) => (curr.id === saved.id ? saved : curr))
            );
          } else {
            onItemsChange((prev) => [saved, ...prev]);
            setQuickName("");
            setQuickDesc("");
            setQuickUrl("");
          }
        }}
      />
    </div>
  );
}
