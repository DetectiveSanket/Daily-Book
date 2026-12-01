"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus, Save } from "lucide-react";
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
  createMilestoneAction,
  updateMilestoneAction,
} from "@/lib/actions/milestones";
import {
  buildCategoryTree,
  flattenCategoryTree,
} from "@/lib/utils/learning-metrics";
import type { CategoryRecord, DomainRecord } from "@/types/learning";
import type {
  MilestonePriority,
  MilestoneRecord,
  MilestoneStatus,
} from "@/types/milestones";
import {
  MILESTONE_PRIORITY_OPTIONS,
  MILESTONE_STATUS_OPTIONS,
} from "./milestone-constants";

interface MilestoneDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  domains: DomainRecord[];
  categories: CategoryRecord[];
  milestone?: MilestoneRecord | null;
  onSaved: (milestone: MilestoneRecord, isEdit: boolean) => void;
}

export function MilestoneDialog({
  open,
  onOpenChange,
  domains,
  categories,
  milestone = null,
  onSaved,
}: MilestoneDialogProps) {
  const isEdit = Boolean(milestone);

  const [title, setTitle] = useState(milestone?.title ?? "");
  const [description, setDescription] = useState(milestone?.description ?? "");
  const [domainId, setDomainId] = useState(milestone?.domainId ?? "");
  const [categoryId, setCategoryId] = useState(milestone?.categoryId ?? "");
  const [priority, setPriority] = useState<MilestonePriority>(
    milestone?.priority ?? "medium"
  );
  const [status, setStatus] = useState<MilestoneStatus>(
    milestone?.status ?? "not_started"
  );
  const [startDate, setStartDate] = useState(milestone?.startDate ?? "");
  const [targetDate, setTargetDate] = useState(milestone?.targetDate ?? "");
  const [progressNote, setProgressNote] = useState(
    milestone?.progressNote ?? ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categoryOptions = useMemo(() => {
    if (!domainId) return [];
    const tree = buildCategoryTree(categories, domainId);
    return flattenCategoryTree(tree);
  }, [categories, domainId]);

  const handleDomainChange = (nextDomainId: string) => {
    setDomainId(nextDomainId);
    if (!nextDomainId) {
      setCategoryId("");
      return;
    }
    const stillValid = categories.some(
      (c) => c.id === categoryId && c.domainId === nextDomainId
    );
    if (!stillValid) {
      setCategoryId("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a milestone title.");
      return;
    }
    if (startDate && targetDate && targetDate < startDate) {
      toast.error("Target date must be on or after the start date.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        priority,
        status,
        domainId: domainId || null,
        categoryId: categoryId || null,
        startDate,
        targetDate,
        progressNote: progressNote.trim(),
      };

      const res = milestone
        ? await updateMilestoneAction({ id: milestone.id, ...payload })
        : await createMilestoneAction(payload);

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to save milestone.");
        return;
      }

      toast.success(isEdit ? "Milestone updated" : "Milestone created");
      onSaved(res.data, isEdit);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Milestone" : "Create Personal Milestone"}
          </DialogTitle>
          <DialogDescription>
            Define a meaningful goal with a target date, priority, and domain.
            Link tasks and learning topics to track real progress.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="milestone-title">Milestone Title</Label>
            <Input
              id="milestone-title"
              placeholder="e.g., Launch Personal Growth OS v1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="milestone-description">Description</Label>
            <textarea
              id="milestone-description"
              placeholder="What does achieving this milestone look like?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={3000}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="milestone-domain">Domain (Optional)</Label>
              <select
                id="milestone-domain"
                value={domainId}
                onChange={(e) => handleDomainChange(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">No Domain</option>
                {domains.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="milestone-category">Category (Optional)</Label>
              <select
                id="milestone-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!domainId || categoryOptions.length === 0}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
              >
                <option value="">
                  {domainId ? "No Category" : "Select a domain first"}
                </option>
                {categoryOptions.map(({ category, depth }) => (
                  <option key={category.id} value={category.id}>
                    {"— ".repeat(depth)}
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="milestone-priority">Priority</Label>
              <select
                id="milestone-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as MilestonePriority)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {MILESTONE_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="milestone-status">Status</Label>
              <select
                id="milestone-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {MILESTONE_STATUS_OPTIONS.filter(
                  (opt) => opt.value !== "cancelled" || isEdit
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="milestone-start-date">Start Date</Label>
              <Input
                id="milestone-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="milestone-target-date">Target Completion Date</Label>
              <Input
                id="milestone-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="milestone-progress-note">
              Reflection / Progress Note
            </Label>
            <textarea
              id="milestone-progress-note"
              placeholder="Key notes, blockers, or context for this milestone..."
              value={progressNote}
              onChange={(e) => setProgressNote(e.target.value)}
              rows={2}
              maxLength={5000}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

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
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : isEdit ? (
                <Save className="mr-1.5 h-4 w-4" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              {isEdit ? "Save Changes" : "Create Milestone"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
