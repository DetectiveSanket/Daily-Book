"use client";

import { useState } from "react";
import { addDays, format, nextMonday, parseISO } from "date-fns";
import { CalendarArrowUp } from "lucide-react";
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
import type { DailyActivityRecord } from "@/types/end-note";

export function PostponeDialog({
  activity,
  open,
  isSubmitting,
  onOpenChange,
  onConfirm,
}: {
  activity: DailyActivityRecord | null;
  open: boolean;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (activityId: string, targetDate: string, reason: string) => void;
}) {
  const baseDate = activity
    ? parseISO(activity.scheduledDate)
    : new Date();
  const tomorrow = format(addDays(baseDate, 1), "yyyy-MM-dd");
  const inTwoDays = format(addDays(baseDate, 2), "yyyy-MM-dd");
  const mondayNext = format(nextMonday(baseDate), "yyyy-MM-dd");

  const [targetDate, setTargetDate] = useState<string>(tomorrow);
  const [reason, setReason] = useState<string>("");

  if (!activity) return null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activity) return;
    onConfirm(activity.id, targetDate, reason.trim());
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && activity) {
          setTargetDate(
            format(addDays(parseISO(activity.scheduledDate), 1), "yyyy-MM-dd")
          );
          setReason("");
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarArrowUp className="h-4 w-4 text-primary" />
            Postpone &amp; Carry Forward
          </DialogTitle>
          <DialogDescription>
            Move &ldquo;{activity.title}&rdquo; to another date. Its original
            scheduled date and postponement history will be preserved.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Quick target date</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={targetDate === tomorrow ? "default" : "outline"}
                onClick={() => setTargetDate(tomorrow)}
              >
                Tomorrow ({format(parseISO(tomorrow), "MMM d")})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={targetDate === inTwoDays ? "default" : "outline"}
                onClick={() => setTargetDate(inTwoDays)}
              >
                In 2 days ({format(parseISO(inTwoDays), "MMM d")})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={targetDate === mondayNext ? "default" : "outline"}
                onClick={() => setTargetDate(mondayNext)}
              >
                Next Mon ({format(parseISO(mondayNext), "MMM d")})
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="postpone-target-date">Or pick a date</Label>
            <Input
              id="postpone-target-date"
              type="date"
              min={tomorrow}
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="postpone-reason">Reason (optional)</Label>
            <Input
              id="postpone-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Ran out of deep-work time today"
              maxLength={300}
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
            <Button
              type="submit"
              disabled={isSubmitting || targetDate <= activity.scheduledDate}
            >
              {isSubmitting ? "Moving..." : "Move Activity"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
