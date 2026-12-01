"use client";

import { useState } from "react";
import {
  CheckSquare,
  GraduationCap,
  Loader2,
  NotebookPen,
} from "lucide-react";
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
  addInboxToEndNoteAction,
  convertInboxToLearningAction,
  convertInboxToTaskAction,
} from "@/lib/actions/inbox";
import type {
  EndNoteInsertTarget,
  InboxDomainOption,
  InboxItemPriority,
  InboxItemRecord,
} from "@/types/inbox";

export type InboxConvertMode = "task" | "learning" | "end_note" | null;

interface InboxConvertDialogProps {
  item: InboxItemRecord | null;
  mode: InboxConvertMode;
  todayDate: string;
  domains: InboxDomainOption[];
  onOpenChange: (open: boolean) => void;
  onConverted: (updatedItem: InboxItemRecord) => void;
}

export function InboxConvertDialog({
  item,
  mode,
  todayDate,
  domains,
  onOpenChange,
  onConverted,
}: InboxConvertDialogProps) {
  const [scheduledDate, setScheduledDate] = useState(todayDate);
  const [priority, setPriority] = useState<InboxItemPriority>(
    item?.priority ?? "medium"
  );
  const [isFocus, setIsFocus] = useState(false);
  const [domainId, setDomainId] = useState<string>(domains[0]?.id ?? "");
  const [endNoteTarget, setEndNoteTarget] = useState<EndNoteInsertTarget>(
    item?.suggestedType === "learning" ? "learning_note" : "unplanned_activity"
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item || !mode) return null;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !mode || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    if (mode === "task") {
      const res = await convertInboxToTaskAction({
        inboxItemId: item.id,
        scheduledDate,
        priority,
        isFocus,
      });
      setIsSubmitting(false);

      if (!res.success || !res.data) {
        setError(res.error ?? "Failed to convert to task.");
        return;
      }

      onConverted({
        ...res.data.inboxItem,
        attachments: item.attachments,
      });
      toast.success("Converted to Task", {
        description: `Scheduled for ${scheduledDate}`,
      });
      onOpenChange(false);
      return;
    }

    if (mode === "learning") {
      const res = await convertInboxToLearningAction({
        inboxItemId: item.id,
        domainId: domainId || null,
        priority,
      });
      setIsSubmitting(false);

      if (!res.success || !res.data) {
        setError(res.error ?? "Failed to convert to learning item.");
        return;
      }

      onConverted({
        ...res.data.inboxItem,
        attachments: item.attachments,
      });
      toast.success("Converted to Learning item");
      onOpenChange(false);
      return;
    }

    if (mode === "end_note") {
      const res = await addInboxToEndNoteAction({
        inboxItemId: item.id,
        localDate: scheduledDate,
        target: endNoteTarget,
      });
      setIsSubmitting(false);

      if (!res.success || !res.data) {
        setError(res.error ?? "Failed to add to END Note.");
        return;
      }

      onConverted({
        ...res.data.inboxItem,
        attachments: item.attachments,
      });
      toast.success("Added to END Note", {
        description: `Linked to ${scheduledDate}`,
      });
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={Boolean(mode)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "task" && (
              <>
                <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Convert to Task
              </>
            )}
            {mode === "learning" && (
              <>
                <GraduationCap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                Convert to Learning Item
              </>
            )}
            {mode === "end_note" && (
              <>
                <NotebookPen className="h-4 w-4 text-primary" />
                Add to END Note
              </>
            )}
          </DialogTitle>
          <DialogDescription className="line-clamp-2">
            Original capture &ldquo;{item.title}&rdquo; will be preserved and
            marked as processed.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          {mode === "task" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="conv-task-date">Schedule Date</Label>
                  <Input
                    id="conv-task-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="conv-task-priority">Priority</Label>
                  <select
                    id="conv-task-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as InboxItemPriority)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFocus}
                  onChange={(e) => setIsFocus(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Mark as Deep Work / Focus task</span>
              </label>
            </>
          )}

          {mode === "learning" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="conv-learn-domain">Domain (optional)</Label>
                <select
                  id="conv-learn-domain"
                  value={domainId}
                  onChange={(e) => setDomainId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="">Unassigned / General</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conv-learn-priority">Priority</Label>
                <select
                  id="conv-learn-priority"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as InboxItemPriority)
                  }
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
          )}

          {mode === "end_note" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="conv-eod-date">END Note Date</Label>
                <Input
                  id="conv-eod-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conv-eod-target">Add to Section</Label>
                <select
                  id="conv-eod-target"
                  value={endNoteTarget}
                  onChange={(e) =>
                    setEndNoteTarget(e.target.value as EndNoteInsertTarget)
                  }
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="unplanned_activity">Unplanned Activity</option>
                  <option value="learning_note">Learning Note</option>
                  <option value="unplanned_note">Unplanned Note</option>
                  <option value="overall_summary">Overall Summary</option>
                  <option value="tomorrow_note">Tomorrow&apos;s Note</option>
                </select>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              {mode === "task"
                ? "Create Task"
                : mode === "learning"
                  ? "Create Learning Item"
                  : "Add to END Note"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
