"use client";

import { useState } from "react";
import { CalendarClock, Lock, LockOpen, Sparkles } from "lucide-react";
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
import type { TimeCapsule } from "@/types/aim-of-year";

export function TimeCapsuleCard({
  year,
  currentYear,
  todayIso,
  capsule,
  onUpdate,
}: {
  year: number;
  currentYear: number;
  todayIso: string;
  capsule: TimeCapsule;
  onUpdate: (next: TimeCapsule) => void;
}) {
  const [draft, setDraft] = useState(capsule.letter);
  const unlockIso = `${year}-12-31`;
  const isFutureYear = year > currentYear;
  const isPastYear = year < currentYear;
  const isUnlockDateReached = todayIso >= unlockIso;

  function handleToggleSeal() {
    if (isFutureYear) {
      toast.info(`${year} Time Capsule opens on Jan 1, ${year}.`);
      return;
    }

    if (!capsule.isSealed) {
      if (isPastYear) return;
      if (draft.trim().length < 10) {
        toast.error(
          "Write at least a sentence to your future self before sealing."
        );
        return;
      }
      onUpdate({
        ...capsule,
        letter: draft.trim(),
        isSealed: true,
        sealedAt: todayIso,
      });
      toast.success(
        `Time Capsule sealed! It will unlock on ${capsule.unlockDateLabel}.`
      );
    } else {
      if (!isUnlockDateReached) {
        toast.info(
          `Locked until ${capsule.unlockDateLabel}. Come back at the end of ${year}!`
        );
        return;
      }
      setDraft(capsule.letter);
      onUpdate({
        ...capsule,
        isSealed: false,
      });
      toast.success(`Unlocked your ${year} Time Capsule!`);
    }
  }

  return (
    <Card className="border-border/80 bg-surface overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">{year} Time Capsule</CardTitle>
              <CardDescription className="text-xs">
                {isFutureYear
                  ? `Opens Jan 1, ${year}`
                  : `Unlocks on ${capsule.unlockDateLabel}`}
              </CardDescription>
            </div>
          </div>
          <Badge
            variant="outline"
            className={
              isFutureYear
                ? "border-border bg-muted text-muted-foreground"
                : capsule.isSealed
                ? isUnlockDateReached
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-warning/40 bg-warning/10 text-warning"
                : isPastYear
                ? "border-border bg-muted text-muted-foreground"
                : "border-primary/40 bg-primary/10 text-primary"
            }
          >
            {isFutureYear
              ? `Opens Jan 1, ${year}`
              : capsule.isSealed
              ? isUnlockDateReached
                ? "Ready to Unlock"
                : "Locked"
              : isPastYear
              ? "Closed"
              : "Open Draft"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {isFutureYear ? (
          <div className="relative overflow-hidden rounded-xl border border-border/70 bg-background/70 p-4 min-h-[128px]">
            <div
              aria-hidden="true"
              className="select-none space-y-2 blur-[4px] opacity-45"
            >
              <div className="h-3 w-3/4 rounded bg-muted" />
              <div className="h-3 w-full rounded bg-muted" />
              <div className="h-3 w-2/3 rounded bg-muted" />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-surface/60 backdrop-blur-[2px] p-4 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Lock className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold text-foreground">
                Locked until Jan 1, {year}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground max-w-[240px]">
                You can write and seal your {year} Time Capsule once {year}{" "}
                begins.
              </p>
            </div>
          </div>
        ) : capsule.isSealed ? (
          <div className="relative overflow-hidden rounded-xl border border-border/70 bg-background/70 p-4 min-h-[128px]">
            <p
              aria-hidden="true"
              className="select-none text-xs leading-relaxed text-muted-foreground blur-[6px] opacity-60"
            >
              {capsule.letter}
            </p>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-surface/55 backdrop-blur-xs p-4 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-warning/15 text-warning">
                <Lock className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold text-foreground">
                {isUnlockDateReached
                  ? `Ready to unlock for ${capsule.unlockDateLabel}!`
                  : `Locked until ${capsule.unlockDateLabel}`}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {capsule.sealedAt
                  ? `Sealed on ${capsule.sealedAt}`
                  : "Sealed for year-end"}
              </p>
            </div>
          </div>
        ) : isPastYear ? (
          <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs text-muted-foreground">
            {capsule.letter
              ? capsule.letter
              : `No Time Capsule letter was written during ${year}.`}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Write a message, promise, or year-end bonus note to yourself.
              Once sealed, it stays{" "}
              <span className="font-medium text-foreground">
                locked &amp; blurred until {capsule.unlockDateLabel}
              </span>
              .
            </p>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
              placeholder={`Dear ${capsule.unlockDateLabel} me: Here is what I want to remember, achieve, and celebrate by the end of ${year}...`}
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
        )}

        {isFutureYear ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled
            className="w-full gap-2 opacity-80"
          >
            <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
            Opens Jan 1, {year}
          </Button>
        ) : capsule.isSealed && !isUnlockDateReached ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled
            className="w-full gap-2 opacity-80"
          >
            <CalendarClock className="h-3.5 w-3.5 text-warning" />
            Locked Until {capsule.unlockDateLabel}
          </Button>
        ) : isPastYear && !capsule.isSealed ? null : (
          <Button
            type="button"
            size="sm"
            onClick={handleToggleSeal}
            className="w-full gap-2"
          >
            {capsule.isSealed ? (
              <>
                <LockOpen className="h-3.5 w-3.5" />
                Unlock &amp; Read Letter
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Seal Until {capsule.unlockDateLabel}
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
