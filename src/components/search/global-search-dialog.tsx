"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { format, parseISO, subDays } from "date-fns";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckSquare,
  Clock,
  Filter,
  Flag,
  GraduationCap,
  Inbox,
  Loader2,
  NotebookPen,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  SearchModule,
  SearchResponse,
  SearchResultItem,
  SearchableModule,
} from "@/types/search";
import { HighlightText } from "./highlight-text";

const RECENT_SEARCHES_KEY = "pgos_recent_searches";
const MAX_RECENT_SEARCHES = 6;
const DEBOUNCE_MS = 250;
const SEARCH_CACHE_TTL_MS = 30_000;
const MAX_SEARCH_CACHE_ENTRIES = 40;

type DatePreset = "all" | "today" | "7d" | "30d" | "custom";

const MODULE_META: Record<
  SearchableModule,
  {
    label: string;
    shortLabel: string;
    icon: typeof CheckSquare;
    badgeClass: string;
  }
> = {
  tasks: {
    label: "Tasks & Activities",
    shortLabel: "Tasks",
    icon: CheckSquare,
    badgeClass:
      "bg-teal-500/10 text-teal-700 border-teal-500/20 dark:text-teal-300",
  },
  end_notes: {
    label: "END Notes & Journal",
    shortLabel: "END Notes",
    icon: NotebookPen,
    badgeClass:
      "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300",
  },
  learning: {
    label: "Learning & Journal",
    shortLabel: "Learning",
    icon: GraduationCap,
    badgeClass:
      "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300",
  },
  inbox: {
    label: "Inbox",
    shortLabel: "Inbox",
    icon: Inbox,
    badgeClass:
      "bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300",
  },
  milestones: {
    label: "Personal Milestones",
    shortLabel: "Milestones",
    icon: Flag,
    badgeClass:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300",
  },
};

const MODULE_ORDER: SearchableModule[] = [
  "tasks",
  "end_notes",
  "learning",
  "inbox",
  "milestones",
];

const STATUS_OPTIONS_BY_MODULE: Record<
  SearchModule,
  Array<{ value: string; label: string }>
> = {
  all: [
    { value: "all", label: "All statuses" },
    { value: "pending", label: "Pending" },
    { value: "in_progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
  ],
  tasks: [
    { value: "all", label: "All statuses" },
    { value: "not_started", label: "Not Started" },
    { value: "pending", label: "Pending" },
    { value: "in_progress", label: "In Progress" },
    { value: "on_hold", label: "On Hold" },
    { value: "completed", label: "Completed" },
    { value: "postponed", label: "Postponed" },
    { value: "blocked", label: "Pending Response" },
    { value: "cancelled", label: "Cancelled" },
  ],
  end_notes: [
    { value: "all", label: "All statuses" },
    { value: "draft", label: "Draft" },
    { value: "in_progress", label: "In Progress" },
    { value: "reviewed", label: "Reviewed" },
  ],
  learning: [
    { value: "all", label: "All statuses" },
    { value: "pending", label: "Pending" },
    { value: "in_progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
    { value: "on_hold", label: "On Hold" },
  ],
  inbox: [
    { value: "all", label: "All statuses" },
    { value: "new", label: "New (Unprocessed)" },
    { value: "processed", label: "Processed" },
    { value: "archived", label: "Archived" },
  ],
  milestones: [
    { value: "all", label: "All statuses" },
    { value: "not_started", label: "Not Started" },
    { value: "in_progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
    { value: "on_hold", label: "On Hold" },
    { value: "cancelled", label: "Cancelled" },
  ],
};

function formatStatusLabel(status: string): string {
  if (status === "blocked") return "Pending Response";
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getStatusVariantClass(status: string | null): string {
  switch (status) {
    case "completed":
    case "reviewed":
    case "processed":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300";
    case "in_progress":
    case "new":
      return "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300";
    case "blocked":
    case "cancelled":
      return "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function formatResultDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  try {
    return format(parseISO(dateStr), "MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

function loadRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function resolveDateRange(
  preset: DatePreset,
  customFrom: string,
  customTo: string
): { dateFrom?: string; dateTo?: string } {
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  switch (preset) {
    case "today":
      return { dateFrom: todayStr, dateTo: todayStr };
    case "7d":
      return {
        dateFrom: format(subDays(today, 6), "yyyy-MM-dd"),
        dateTo: todayStr,
      };
    case "30d":
      return {
        dateFrom: format(subDays(today, 29), "yyyy-MM-dd"),
        dateTo: todayStr,
      };
    case "custom":
      return {
        dateFrom: customFrom || undefined,
        dateTo: customTo || undefined,
      };
    default:
      return {};
  }
}

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const queryCacheRef = useRef<
    Map<string, { data: SearchResponse; expiresAt: number }>
  >(new Map());

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedModule, setSelectedModule] = useState<SearchModule>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customDateFrom, setCustomDateFrom] = useState("");
  const [customDateTo, setCustomDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [moduleCounts, setModuleCounts] = useState<
    Record<SearchableModule, number>
  >({
    tasks: 0,
    end_notes: 0,
    learning: 0,
    inbox: 0,
    milestones: 0,
  });
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadRecentSearches()
  );
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  // Focus input on open; clear ephemeral search cache when closed so new mutations reflect on next open
  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    } else {
      abortControllerRef.current?.abort();
      queryCacheRef.current.clear();
    }
  }, [open]);

  const dateRange = useMemo(
    () => resolveDateRange(datePreset, customDateFrom, customDateTo),
    [datePreset, customDateFrom, customDateTo]
  );

  const executeSearch = useCallback(
    async (searchTerm: string, offset: number, append: boolean) => {
      if (!searchTerm) return;

      const params = new URLSearchParams({
        q: searchTerm,
        module: selectedModule,
        limit: selectedModule === "all" ? "5" : "15",
        offset: String(offset),
      });
      if (statusFilter && statusFilter !== "all") {
        params.set("status", statusFilter);
      }
      if (dateRange.dateFrom) {
        params.set("dateFrom", dateRange.dateFrom);
      }
      if (dateRange.dateTo) {
        params.set("dateTo", dateRange.dateTo);
      }

      const queryKey = params.toString();
      const cached = queryCacheRef.current.get(queryKey);
      if (cached && cached.expiresAt > Date.now()) {
        abortControllerRef.current?.abort();
        const data = cached.data;
        setResults((prev) =>
          append ? [...prev, ...data.results] : data.results
        );
        setModuleCounts(data.moduleCounts);
        setTotalCount(data.totalCount);
        setHasMore(data.hasMore);
        setNextOffset(data.nextOffset);
        setError(null);
        setIsLoading(false);
        setIsLoadingMore(false);
        if (!append) {
          setActiveIndex(data.results.length > 0 ? 0 : -1);
        }
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const res = await fetch(`/api/search?${queryKey}`, {
          method: "GET",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || "Search request failed");
        }

        const data = payload as SearchResponse;
        if (queryCacheRef.current.size >= MAX_SEARCH_CACHE_ENTRIES) {
          const oldestKey = queryCacheRef.current.keys().next().value;
          if (oldestKey) {
            queryCacheRef.current.delete(oldestKey);
          }
        }
        queryCacheRef.current.set(queryKey, {
          data,
          expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
        });

        setResults((prev) =>
          append ? [...prev, ...data.results] : data.results
        );
        setModuleCounts(data.moduleCounts);
        setTotalCount(data.totalCount);
        setHasMore(data.hasMore);
        setNextOffset(data.nextOffset);
        if (!append) {
          setActiveIndex(data.results.length > 0 ? 0 : -1);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Unable to complete search. Please try again."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [selectedModule, statusFilter, dateRange.dateFrom, dateRange.dateTo]
  );

  // Debounce search and trigger fetch asynchronously in timer callback
  useEffect(() => {
    const trimmed = query.trim();
    if (!open || !trimmed) return;

    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      void executeSearch(trimmed, 0, false);
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [open, query, executeSearch]);

  const handleQueryChange = useCallback((nextValue: string) => {
    setQuery(nextValue);
    const trimmed = nextValue.trim();
    if (!trimmed) {
      abortControllerRef.current?.abort();
      setDebouncedQuery("");
      setResults([]);
      setTotalCount(0);
      setHasMore(false);
      setNextOffset(null);
      setError(null);
      setIsLoading(false);
      setActiveIndex(-1);
    } else {
      setIsLoading(true);
    }
  }, []);

  const recordRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      saveRecentSearches(next);
      return next;
    });
  }, []);

  const handleSelectResult = useCallback(
    (item: SearchResultItem) => {
      recordRecentSearch(query || debouncedQuery);
      onOpenChange(false);
      router.push(item.href);
    },
    [query, debouncedQuery, recordRecentSearch, onOpenChange, router]
  );

  const handleClearSearch = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
    setResults([]);
    setTotalCount(0);
    setHasMore(false);
    setNextOffset(null);
    setError(null);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedModule("all");
    setStatusFilter("all");
    setDatePreset("all");
    setCustomDateFrom("");
    setCustomDateTo("");
  }, []);

  const handleModuleChange = useCallback((mod: SearchModule) => {
    setSelectedModule(mod);
    setStatusFilter("all");
  }, []);

  const hasActiveFilters =
    selectedModule !== "all" ||
    statusFilter !== "all" ||
    datePreset !== "all";

  // Group results by module in consistent display order
  const groupedResults = useMemo(() => {
    const groups: Array<{
      module: SearchableModule;
      items: SearchResultItem[];
    }> = [];

    for (const mod of MODULE_ORDER) {
      const items = results.filter((r) => r.module === mod);
      if (items.length > 0) {
        groups.push({ module: mod, items });
      }
    }
    return groups;
  }, [results]);

  // Flat ordered list matching grouped display for keyboard navigation
  const flatOrderedResults = useMemo(
    () => groupedResults.flatMap((g) => g.items),
    [groupedResults]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (flatOrderedResults.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        prev < flatOrderedResults.length - 1 ? prev + 1 : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : flatOrderedResults.length - 1
      );
    } else if (event.key === "Enter" && activeIndex >= 0) {
      const target = flatOrderedResults[activeIndex];
      if (target) {
        event.preventDefault();
        handleSelectResult(target);
      }
    }
  };

  const statusOptions = STATUS_OPTIONS_BY_MODULE[selectedModule];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onKeyDown={handleKeyDown}
        className="top-[8%] sm:top-[10%] translate-y-0 sm:max-w-2xl p-0 gap-0 overflow-hidden border border-border bg-surface shadow-2xl"
      >
        <DialogTitle className="sr-only">Global Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search across tasks, END Notes, learning items, inbox, and milestones.
        </DialogDescription>

        {/* Search Input Header */}
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 sm:px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search tasks, END Notes, learning, inbox, milestones..."
            aria-label="Search workspace"
            className="h-9 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
          />
          {isLoading && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          )}
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant={showFilters || hasActiveFilters ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setShowFilters((prev) => !prev)}
            className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
            aria-expanded={showFilters}
          >
            <Filter className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Filters</span>
            {hasActiveFilters && (
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="h-7 w-7 shrink-0 text-muted-foreground sm:hidden"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Module Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-muted/30 px-3.5 py-2 sm:px-4">
          <button
            type="button"
            onClick={() => handleModuleChange("all")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
              selectedModule === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground border border-border"
            )}
          >
            <span>All</span>
            {debouncedQuery && (
              <span className="opacity-80">{totalCount}</span>
            )}
          </button>
          {MODULE_ORDER.map((mod) => {
            const meta = MODULE_META[mod];
            const Icon = meta.icon;
            const count = moduleCounts[mod];
            const isActive = selectedModule === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => handleModuleChange(mod)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground border border-border"
                )}
              >
                <Icon className="h-3 w-3" />
                <span>{meta.shortLabel}</span>
                {debouncedQuery && (
                  <span className="opacity-80">{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Advanced Filters Bar */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/20 px-3.5 py-2.5 text-xs sm:px-4">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="search-status-filter"
                className="text-muted-foreground font-medium"
              >
                Status:
              </label>
              <select
                id="search-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="search-date-preset"
                className="text-muted-foreground font-medium"
              >
                Date:
              </label>
              <select
                id="search-date-preset"
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">Any date</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="custom">Custom range</option>
              </select>
            </div>

            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Input
                  type="date"
                  value={customDateFrom}
                  onChange={(e) => setCustomDateFrom(e.target.value)}
                  aria-label="From date"
                  className="h-7 w-32 px-2 text-xs"
                />
                <span className="text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customDateTo}
                  onChange={(e) => setCustomDateTo(e.target.value)}
                  aria-label="To date"
                  className="h-7 w-32 px-2 text-xs"
                />
              </div>
            )}

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="ml-auto h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-3 sm:p-4">
          {/* Empty Query: Show Recent Searches */}
          {!query.trim() && (
            <div className="space-y-4">
              {recentSearches.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecentSearches([]);
                        saveRecentSearches([]);
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex items-center rounded-lg border border-border bg-muted/40 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleQueryChange(term)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-foreground hover:bg-muted rounded-l-lg"
                        >
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span>{term}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove recent search ${term}`}
                          onClick={() => {
                            const next = recentSearches.filter((r) => r !== term);
                            setRecentSearches(next);
                            saveRecentSearches(next);
                          }}
                          className="px-1.5 py-1.5 text-muted-foreground hover:text-foreground rounded-r-lg"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    Search across Personal Growth OS
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Find tasks, daily END Notes, learning topics & journal
                    entries, inbox captures, and personal milestones.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Loading State */}
          {query.trim() && isLoading && results.length === 0 && (
            <div className="space-y-3 py-2" aria-label="Loading search results">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center">
              <AlertCircle className="mb-2 h-6 w-6 text-destructive" />
              <p className="text-sm font-medium text-foreground">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => executeSearch(debouncedQuery, 0, false)}
              >
                Try again
              </Button>
            </div>
          )}

          {/* Empty Results State */}
          {!isLoading &&
            !error &&
            debouncedQuery &&
            results.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Search className="mb-2.5 h-7 w-7 text-muted-foreground/60" />
                <p className="text-sm font-medium text-foreground">
                  No matching records found
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  No results matched &ldquo;{debouncedQuery}&rdquo;
                  {hasActiveFilters ? " with the current filters." : "."}
                </p>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilters}
                    className="mt-3 gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset filters
                  </Button>
                )}
              </div>
            )}

          {/* Grouped Results */}
          {!error && groupedResults.length > 0 && (
            <div className="space-y-4">
              {groupedResults.map((group) => {
                const meta = MODULE_META[group.module];
                const GroupIcon = meta.icon;
                return (
                  <section key={group.module} className="space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <GroupIcon className="h-3.5 w-3.5" />
                        <span>{meta.label}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {moduleCounts[group.module]} match
                        {moduleCounts[group.module] === 1 ? "" : "es"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const flatIdx = flatOrderedResults.findIndex(
                          (r) => r.id === item.id && r.kind === item.kind
                        );
                        const isSelected = flatIdx === activeIndex;
                        const formattedDate = formatResultDate(item.date);

                        return (
                          <button
                            key={`${item.kind}-${item.id}`}
                            type="button"
                            onClick={() => handleSelectResult(item)}
                            onMouseEnter={() => setActiveIndex(flatIdx)}
                            className={cn(
                              "group flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                              isSelected
                                ? "border-primary/40 bg-primary/5"
                                : "border-transparent hover:border-border hover:bg-muted/50"
                            )}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-medium text-foreground">
                                  <HighlightText
                                    text={item.title}
                                    query={debouncedQuery}
                                  />
                                </span>
                                {item.kind === "learning_journal_entry" && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    Journal
                                  </Badge>
                                )}
                                {item.kind === "daily_activity" && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    Activity
                                  </Badge>
                                )}
                              </div>

                              {item.snippet && (
                                <p className="line-clamp-2 text-xs text-muted-foreground">
                                  <HighlightText
                                    text={item.snippet}
                                    query={debouncedQuery}
                                  />
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                                {item.status && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] px-1.5 py-0 font-medium",
                                      getStatusVariantClass(item.status)
                                    )}
                                  >
                                    {formatStatusLabel(item.status)}
                                  </Badge>
                                )}
                                {item.priority && (
                                  <span className="capitalize">
                                    {item.priority} priority
                                  </span>
                                )}
                                {formattedDate && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    {formattedDate}
                                  </span>
                                )}
                              </div>
                            </div>

                            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {/* Incremental Pagination */}
              {hasMore && nextOffset !== null && (
                <div className="pt-2 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLoadingMore}
                    onClick={() =>
                      executeSearch(debouncedQuery, nextOffset, true)
                    }
                    className="w-full sm:w-auto"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Loading more...
                      </>
                    ) : (
                      "Load more results"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="hidden sm:flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>{" "}
              Navigate
            </span>
            <span>
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                Enter
              </kbd>{" "}
              Open
            </span>
            <span>
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>{" "}
              Close
            </span>
          </div>
          <span>{totalCount > 0 ? `${totalCount} total matches` : "Global Search"}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
