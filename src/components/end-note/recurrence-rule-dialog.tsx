"use client";

import { useState } from "react";
import { Repeat } from "lucide-react";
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
import { cn } from "@/lib/utils";
import {
  formatRecurrenceSummary,
  getIsoWeekday,
} from "@/lib/utils/recurrence";
import type {
  ActivityPriority,
  RecurrenceEditScope,
  RecurrenceFrequency,
  RecurrenceRuleRecord,
} from "@/types/end-note";

const WEEKDAY_BUTTONS: Array<{ value: number; label: string }> = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

const FREQUENCY_UNIT_LABEL: Record<RecurrenceFrequency, string> = {
  daily: "day(s)",
  weekly: "week(s)",
  monthly: "month(s)",
  yearly: "year(s)",
};

export interface RecurrenceRuleFormSubmit {
  title: string;
  description: string;
  priority: ActivityPriority;
  frequency: RecurrenceFrequency;
  intervalCount: number;
  weekdays: number[] | null;
  startDate: string;
  endDate: string | null;
  editScope: RecurrenceEditScope;
}

export function RecurrenceRuleDialog({
  rule,
  defaultStartDate,
  open,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: {
  rule: RecurrenceRuleRecord | null;
  defaultStartDate: string;
  open: boolean;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: RecurrenceRuleFormSubmit) => Promise<void>;
}) {
  const isEditing = Boolean(rule);

  const [title, setTitle] = useState(() => rule?.title ?? "");
  const [description, setDescription] = useState(() => rule?.description ?? "");
  const [priority, setPriority] = useState<ActivityPriority>(
    () => rule?.priority ?? "medium"
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    () => rule?.frequency ?? "daily"
  );
  const [intervalCount, setIntervalCount] = useState<number>(
    () => rule?.intervalCount ?? 1
  );
  const [startDate, setStartDate] = useState<string>(
    () => rule?.startDate ?? defaultStartDate
  );
  const [endDate, setEndDate] = useState<string>(() => rule?.endDate ?? "");
  const [weekdays, setWeekdays] = useState<number[]>(() =>
    rule?.weekdays && rule.weekdays.length > 0
      ? rule.weekdays
      : [getIsoWeekday(rule?.startDate ?? defaultStartDate)]
  );
  const [editScope, setEditScope] =
    useState<RecurrenceEditScope>("future_only");

  function toggleWeekday(day: number) {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day];
    });
  }

  const previewSummary = formatRecurrenceSummary({
    frequency,
    intervalCount: Math.max(1, intervalCount || 1),
    weekdays: frequency === "weekly" ? weekdays : null,
    dayOfMonth: null,
    startDate: startDate || defaultStartDate,
    endDate: endDate || null,
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !startDate) return;

    await onSubmit({
      title: trimmed,
      description: description.trim(),
      priority,
      frequency,
      intervalCount: Math.max(1, Math.floor(intervalCount || 1)),
      weekdays: frequency === "weekly" ? weekdays : null,
      startDate,
      endDate: endDate.trim() || null,
      editScope,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-primary" />
            {isEditing ? "Edit Recurring Task" : "New Recurring Task"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the recurring schedule and choose whether changes apply only to future occurrences or the entire rule."
              : "Automatically generate planned tasks in your END Notes on a repeating schedule."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rec-title">Task title</Label>
            <Input
              id="rec-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning deep work block or Weekly review"
              maxLength={200}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rec-description">Description (optional)</Label>
            <Input
              id="rec-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context or checklist notes..."
              maxLength={2000}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="rec-frequency">Frequency</Label>
              <select
                id="rec-frequency"
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as RecurrenceFrequency)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-interval">
                Every {FREQUENCY_UNIT_LABEL[frequency]}
              </Label>
              <Input
                id="rec-interval"
                type="number"
                min={1}
                max={365}
                value={intervalCount}
                onChange={(e) =>
                  setIntervalCount(Math.max(1, Number(e.target.value) || 1))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-priority">Priority</Label>
              <select
                id="rec-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as ActivityPriority)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {frequency === "weekly" && (
            <div className="space-y-1.5">
              <Label>Repeat on weekdays</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_BUTTONS.map((day) => {
                  const selected = weekdays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleWeekday(day.value)}
                      aria-pressed={selected}
                      className={cn(
                        "h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rec-start-date">Start date</Label>
              <Input
                id="rec-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-end-date">End date (optional)</Label>
              <Input
                id="rec-end-date"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground">
            <span className="font-medium text-primary">Schedule: </span>
            {previewSummary}
            {endDate ? ` until ${endDate}` : ""}
          </div>

          {isEditing && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-3">
              <Label className="text-xs font-semibold">
                Apply changes to
              </Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setEditScope("future_only")}
                  className={cn(
                    "rounded-lg border p-2.5 text-left text-xs transition-colors",
                    editScope === "future_only"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  <p className="font-medium text-foreground">
                    Future occurrences only
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Updates the rule and upcoming dates after today.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setEditScope("entire_rule")}
                  className={cn(
                    "rounded-lg border p-2.5 text-left text-xs transition-colors",
                    editScope === "entire_rule"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  <p className="font-medium text-foreground">
                    Entire recurring rule
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Also updates today&apos;s and pending uncompleted tasks.
                  </p>
                </button>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                !title.trim() ||
                !startDate ||
                (Boolean(endDate) && endDate < startDate)
              }
            >
              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Recurring Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
