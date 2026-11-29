"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Plus, Rocket, Save } from "lucide-react";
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
import type {
  GoalTier,
  LifePillar,
  YearGoal,
  YearQuarter,
} from "@/types/aim-of-year";

const PILLARS: LifePillar[] = [
  "Career & Craft",
  "Health & Energy",
  "Learning & Mind",
  "Wealth & Freedom",
  "Relationships",
  "Inner Peace",
];

const QUARTERS: YearQuarter[] = ["Full Year", "Q1", "Q2", "Q3", "Q4"];
const TIERS: { value: GoalTier; label: string }[] = [
  { value: "moonshot", label: "Moonshot (Big Bet)" },
  { value: "target", label: "Targeted Goal" },
  { value: "agenda", label: "Year Agenda / Habit" },
];

const UNIT_PRESETS = [
  { label: "%", target: 100 },
  { label: "phases", target: 4 },
  { label: "milestones", target: 10 },
  { label: "books", target: 12 },
  { label: "clients", target: 10 },
  { label: "days", target: 100 },
];

const goalSchema = z.object({
  title: z.string().trim().min(2, "Enter a clear goal or agenda title"),
  whyItMatters: z.string().trim().max(240).optional(),
  tier: z.enum(["moonshot", "target", "agenda"]),
  pillar: z.enum([
    "Career & Craft",
    "Health & Energy",
    "Learning & Mind",
    "Wealth & Freedom",
    "Relationships",
    "Inner Peace",
  ]),
  quarter: z.enum(["Full Year", "Q1", "Q2", "Q3", "Q4"]),
  targetValue: z.coerce
    .number()
    .int()
    .min(1, "Target must be at least 1")
    .max(100000),
  unit: z.string().trim().min(1, "Unit required (e.g. %, phases, books)"),
});

type GoalFormValues = z.infer<typeof goalSchema>;

export function GoalCreateDialog({
  open,
  onOpenChange,
  year,
  editingGoal,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  editingGoal?: YearGoal | null;
  onSave: (goal: Omit<YearGoal, "id">, editingGoalId?: string) => void;
}) {
  const isEditing = Boolean(editingGoal);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(goalSchema) as any,
    defaultValues: {
      title: "",
      whyItMatters: "",
      tier: "target",
      pillar: "Career & Craft",
      quarter: "Full Year",
      targetValue: 4,
      unit: "phases",
    },
  });

  useEffect(() => {
    if (open) {
      if (editingGoal) {
        reset({
          title: editingGoal.title,
          whyItMatters: editingGoal.whyItMatters,
          tier: editingGoal.tier,
          pillar: editingGoal.pillar,
          quarter: editingGoal.quarter,
          targetValue: editingGoal.targetValue,
          unit: editingGoal.unit,
        });
      } else {
        reset({
          title: "",
          whyItMatters: "",
          tier: "target",
          pillar: "Career & Craft",
          quarter: "Full Year",
          targetValue: 4,
          unit: "phases",
        });
      }
    }
  }, [open, editingGoal, reset]);

  const watchedTarget = useWatch({ control, name: "targetValue" }) || 1;
  const watchedUnit = useWatch({ control, name: "unit" }) || "units";

  function onSubmit(values: GoalFormValues) {
    const prevCurrent = editingGoal?.currentValue ?? 0;
    const clampedCurrent = Math.min(prevCurrent, values.targetValue);

    onSave(
      {
        year,
        title: values.title,
        whyItMatters:
          values.whyItMatters && values.whyItMatters.length > 0
            ? values.whyItMatters
            : "Committed for my future self.",
        tier: values.tier,
        pillar: values.pillar,
        quarter: values.quarter,
        currentValue: clampedCurrent,
        targetValue: values.targetValue,
        unit: values.unit,
        momentum:
          clampedCurrent >= values.targetValue ? "achieved" : "on_track",
        pinnedToToday: editingGoal?.pinnedToToday ?? false,
      },
      editingGoal?.id
    );
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEditing ? (
              <Pencil className="h-4 w-4 text-primary" />
            ) : (
              <Rocket className="h-4 w-4 text-primary" />
            )}
            {isEditing
              ? `Edit ${year} Goal / Agenda`
              : `Add ${year} Goal or Agenda`}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your goal details, target count, or unit."
              : "Turn a New Year note into a measurable target tied to a life pillar and quarter."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="goal-title">Goal / Agenda Title</Label>
            <Input
              id="goal-title"
              placeholder="e.g. Build my business, Run 500 km, Read 12 books"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-why">Why It Matters (Note to Future Self)</Label>
            <Input
              id="goal-why"
              placeholder="What changes in your life if you achieve this?"
              {...register("whyItMatters")}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="goal-tier">Tier</Label>
              <select
                id="goal-tier"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                {...register("tier")}
              >
                {TIERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-pillar">Life Pillar</Label>
              <select
                id="goal-pillar"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                {...register("pillar")}
              >
                {PILLARS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-quarter">Quarter</Label>
              <select
                id="goal-quarter"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                {...register("quarter")}
              >
                {QUARTERS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-target">Target Count (Steps)</Label>
                <Input
                  id="goal-target"
                  type="number"
                  min={1}
                  {...register("targetValue")}
                />
                {errors.targetValue && (
                  <p className="text-xs text-destructive">
                    {errors.targetValue.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-unit">Unit (What you count)</Label>
                <Input
                  id="goal-unit"
                  placeholder="%, phases, books..."
                  {...register("unit")}
                />
                {errors.unit && (
                  <p className="text-xs text-destructive">
                    {errors.unit.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground mr-1">
                Quick presets:
              </span>
              {UNIT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setValue("unit", preset.label, { shouldValidate: true });
                    if (!isEditing) {
                      setValue("targetValue", preset.target, {
                        shouldValidate: true,
                      });
                    }
                  }}
                  className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Preview: Progress tracks as{" "}
              <span className="font-semibold text-foreground">
                0 / {watchedTarget} {watchedUnit}
              </span>{" "}
              (use <code className="font-mono">4 phases</code> or{" "}
              <code className="font-mono">100 %</code> for big projects like
              building a business).
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-1.5">
              {isEditing ? (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Lock Into {year}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
