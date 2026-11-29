"use client";

import { useState, useTransition } from "react";
import { Award, Lock, LockOpen, Save } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import type { YearEndHarvest } from "@/types/aim-of-year";

export function YearEndHarvestCard({
  year,
  todayIso,
  harvest,
  onSave,
}: {
  year: number;
  todayIso: string;
  harvest: YearEndHarvest;
  onSave: (next: YearEndHarvest) => Promise<void> | void;
}) {
  const [achievement, setAchievement] = useState(harvest.achievement);
  const [experience, setExperience] = useState(harvest.experience);
  const [message, setMessage] = useState(harvest.message);
  const [isPending, startTransition] = useTransition();

  const unlockIso = `${year}-12-31`;
  const isUnlocked = todayIso >= unlockIso;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isUnlocked) return;
    if (!achievement.trim() && !experience.trim() && !message.trim()) {
      toast.error("Write at least one achievement, experience, or message.");
      return;
    }

    startTransition(async () => {
      await onSave({
        achievement: achievement.trim(),
        experience: experience.trim(),
        message: message.trim(),
      });
    });
  }

  return (
    <Card className="border-border/80 bg-surface overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <Award className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">{year} Year-End Vault</CardTitle>
              <CardDescription className="text-xs">
                Opens only on Dec 31, {year}
              </CardDescription>
            </div>
          </div>

          <Badge
            variant="outline"
            className={
              isUnlocked
                ? "border-success/40 bg-success/10 text-success"
                : "border-warning/40 bg-warning/10 text-warning"
            }
          >
            {isUnlocked ? (
              <span className="inline-flex items-center gap-1">
                <LockOpen className="h-3 w-3" />
                Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" />
                Locked
              </span>
            )}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {!isUnlocked ? (
          <div className="relative overflow-hidden rounded-xl border border-border/70 bg-background/70 p-4">
            <div
              aria-hidden="true"
              className="select-none space-y-2.5 blur-[3.5px] opacity-55"
            >
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  1. Biggest Achievement / Milestone
                </p>
                <div className="mt-1 h-7 rounded-md bg-muted/80" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  2. Defining Experience &amp; Lesson
                </p>
                <div className="mt-1 h-7 rounded-md bg-muted/80" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  3. Final Message for {year}
                </p>
                <div className="mt-1 h-10 rounded-md bg-muted/80" />
              </div>
            </div>

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/60 backdrop-blur-[2px] p-4 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-warning/15 text-warning">
                <Lock className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold text-foreground">
                Locked all year · Unlocks Dec 31, {year}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground max-w-[240px]">
                On Dec 31, record your biggest achievement, defining experience,
                and final message for {year}.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="harvest-achievement" className="text-xs">
                Biggest Achievement / Milestone
              </Label>
              <Input
                id="harvest-achievement"
                value={achievement}
                onChange={(e) => setAchievement(e.target.value)}
                placeholder={`What are you proudest of achieving in ${year}?`}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="harvest-experience" className="text-xs">
                Defining Experience &amp; Lesson
              </Label>
              <Input
                id="harvest-experience"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder={`What moment or lesson shaped your ${year}?`}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="harvest-message" className="text-xs">
                Year-End Message
              </Label>
              <textarea
                id="harvest-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder={`Your closing words & gratitude for ${year}...`}
                className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="w-full gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              {isPending ? "Saving..." : `Save ${year} Reflection`}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
