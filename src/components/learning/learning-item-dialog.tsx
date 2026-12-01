"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createLearningItemAction,
  seedStarterDomainsAction,
} from "@/lib/actions/learning";
import { cn } from "@/lib/utils";
import {
  buildCategoryTree,
  flattenCategoryTree,
} from "@/lib/utils/learning-metrics";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningPriority,
  LearningStatus,
} from "@/types/learning";
import {
  LEARNING_PRIORITY_OPTIONS,
  LEARNING_STATUS_OPTIONS,
} from "./learning-constants";

interface LearningItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  domains: DomainRecord[];
  categories: CategoryRecord[];
  defaultDomainId?: string | null;
  defaultCategoryId?: string | null;
  onCreated: (item: LearningItemRecord) => void;
  onDomainsSeeded?: (
    domains: DomainRecord[],
    categories: CategoryRecord[]
  ) => void;
}

export function LearningItemDialog({
  open,
  onOpenChange,
  domains,
  categories,
  defaultDomainId = null,
  defaultCategoryId = null,
  onCreated,
  onDomainsSeeded,
}: LearningItemDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [domainId, setDomainId] = useState<string>(defaultDomainId ?? "");
  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId ?? "");
  const [priority, setPriority] = useState<LearningPriority>("medium");
  const [status, setStatus] = useState<LearningStatus>("in_progress");
  const [isRecommended, setIsRecommended] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSeedingDomains, setIsSeedingDomains] = useState(false);

  const handleSeedDomains = async () => {
    setIsSeedingDomains(true);
    try {
      const res = await seedStarterDomainsAction();
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to load starter domains.");
        return;
      }
      if (res.data.domains.length === 0) {
        toast.info("Starter domains already exist. Refreshing list...");
        return;
      }
      onDomainsSeeded?.(res.data.domains, res.data.categories);
      if (res.data.domains[0]) {
        setDomainId(res.data.domains[0].id);
      }
      toast.success(`Loaded ${res.data.domains.length} starter domains.`);
    } finally {
      setIsSeedingDomains(false);
    }
  };

  const flatCategories = useMemo(() => {
    if (!domainId) return [];
    const tree = buildCategoryTree(categories, domainId);
    return flattenCategoryTree(tree);
  }, [categories, domainId]);

  const handleDomainChange = (nextDomainId: string) => {
    setDomainId(nextDomainId);
    setCategoryId("");
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPersonalNotes("");
    setDomainId(defaultDomainId ?? "");
    setCategoryId(defaultCategoryId ?? "");
    setPriority("medium");
    setStatus("in_progress");
    setIsRecommended(false);
    setStartDate("");
    setTargetDate("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a learning topic title.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createLearningItemAction({
        title: title.trim(),
        description: description.trim(),
        personalNotes: personalNotes.trim(),
        domainId: domainId || null,
        categoryId: categoryId || null,
        priority,
        status,
        isRecommended,
        startDate,
        targetDate,
      });

      if (!result.success || !result.data) {
        toast.error(result.error ?? "Failed to create learning topic.");
        return;
      }

      toast.success("Learning topic added.");
      onCreated(result.data);
      resetForm();
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New Learning Topic</DialogTitle>
          <DialogDescription>
            Capture a skill, concept, or technology to explore and track.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-topic-title">Title *</Label>
            <Input
              id="new-topic-title"
              placeholder="e.g., Distributed Caching with Redis, RAG Evaluation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-topic-desc">Description</Label>
            <textarea
              id="new-topic-desc"
              rows={2}
              placeholder="Why does this matter or what do you want to understand?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-input/30"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="new-topic-domain">Domain</Label>
                {domains.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedDomains}
                    disabled={isSeedingDomains}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {isSeedingDomains ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Load Starter Domains
                  </button>
                )}
              </div>
              <select
                id="new-topic-domain"
                value={domainId}
                onChange={(e) => handleDomainChange(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              >
                <option value="">Unassigned</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-topic-category">Category</Label>
              <select
                id="new-topic-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!domainId || flatCategories.length === 0}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring disabled:opacity-50 dark:bg-input/30"
              >
                <option value="">
                  {!domainId
                    ? "Select a domain first"
                    : flatCategories.length === 0
                      ? "No categories in domain"
                      : "None"}
                </option>
                {flatCategories.map(({ category, depth }) => (
                  <option key={category.id} value={category.id}>
                    {"\u00A0\u00A0".repeat(depth)}
                    {depth > 0 ? "↳ " : ""}
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-topic-priority">Priority</Label>
              <select
                id="new-topic-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as LearningPriority)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              >
                {LEARNING_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-topic-status">Status</Label>
              <select
                id="new-topic-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LearningStatus)}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              >
                {LEARNING_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-topic-start">Start Date</Label>
              <Input
                id="new-topic-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-topic-target">Target Date</Label>
              <Input
                id="new-topic-target"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-topic-notes">Personal Notes</Label>
            <textarea
              id="new-topic-notes"
              rows={2}
              placeholder="Initial thoughts, prerequisites, or context..."
              value={personalNotes}
              onChange={(e) => setPersonalNotes(e.target.value)}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-input/30"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsRecommended((v) => !v)}
            className={cn(
              "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
              isRecommended
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60"
            )}
          >
            <span className="flex items-center gap-2 font-medium">
              <Star
                className={cn(
                  "h-4 w-4",
                  isRecommended && "fill-amber-500 text-amber-500"
                )}
              />
              Mark as Recommended Topic
            </span>
            <span className="text-xs">
              {isRecommended ? "Recommended" : "Optional"}
            </span>
          </button>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add Topic
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
