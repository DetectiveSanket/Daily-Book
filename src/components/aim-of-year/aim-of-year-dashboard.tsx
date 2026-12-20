"use client";

import { useMemo, useRef, useState } from "react";
import {
  Ban,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  Flame,
  Minus,
  Pencil,
  Pin,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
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
import {
  addInOutItemAction,
  createYearGoalAction,
  deleteYearGoalAction,
  ensureYearBlueprintAction,
  toggleInOutItemAction,
  toggleYearGoalPinAction,
  updateAntiGoalsAction,
  updateManifestoAction,
  updatePillarScoreAction,
  updateTimeCapsuleAction,
  updateYearEndHarvestAction,
  updateYearGoalAction,
  updateYearGoalProgressAction,
} from "@/lib/actions/aim-of-year";
import { cn } from "@/lib/utils";
import {
  LIFE_PILLARS,
  type AimOfYearSeed,
  type GoalMomentum,
  type GoalTier,
  type LifePillar,
  type TimeCapsule,
  type YearBlueprint,
  type YearEndHarvest,
  type YearGoal,
  type YearQuarter,
} from "@/types/aim-of-year";
import { IndianDateTime } from "./indian-date-time";
import { TimeCapsuleCard } from "./time-capsule-card";
import { YearEndHarvestCard } from "./year-end-harvest-card";

const GoalCreateDialog = dynamic(
  () => import("./goal-create-dialog").then((mod) => mod.GoalCreateDialog),
  { ssr: false }
);

const LifeRadarChart = dynamic(
  () => import("./life-radar-chart").then((mod) => mod.LifeRadarChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[240px] w-full animate-pulse rounded-xl bg-muted/40" />
    ),
  }
);

const QUARTER_FILTERS: { value: "All" | YearQuarter; label: string }[] = [
  { value: "All", label: "All" },
  { value: "Full Year", label: "Full Year" },
  { value: "Q1", label: "Q1 (Jan–Mar)" },
  { value: "Q2", label: "Q2 (Apr–Jun)" },
  { value: "Q3", label: "Q3 (Jul–Sep)" },
  { value: "Q4", label: "Q4 (Oct–Dec)" },
];

const TIER_STYLES: Record<GoalTier, { label: string; className: string }> = {
  moonshot: {
    label: "Moonshot",
    className: "bg-warning/15 text-warning border-warning/30",
  },
  target: {
    label: "Targeted Goal",
    className: "bg-primary/15 text-primary border-primary/30",
  },
  agenda: {
    label: "Year Agenda",
    className: "bg-muted text-muted-foreground border-border",
  },
};

const MOMENTUM_STYLES: Record<
  GoalMomentum,
  { label: string; className: string }
> = {
  achieved: {
    label: "Achieved",
    className: "bg-success/15 text-success border-0",
  },
  on_track: {
    label: "On Track",
    className: "bg-primary/15 text-primary border-0",
  },
  needs_push: {
    label: "Needs Push",
    className: "bg-warning/15 text-warning border-0",
  },
  at_risk: {
    label: "At Risk",
    className: "bg-destructive/15 text-destructive border-0",
  },
};

function createBlankLocalBlueprint(year: number): YearBlueprint {
  return {
    year,
    wordOfYear: "",
    northStarMantra: "",
    antiGoals: [],
    pillars: LIFE_PILLARS.map((pillar) => ({
      pillar,
      currentScore: 5,
      targetScore: 8,
    })),
    goals: [],
    inOutItems: [],
    timeCapsule: {
      letter: "",
      isSealed: false,
      sealedAt: null,
      unlockDateLabel: `Dec 31, ${year}`,
    },
    yearEndHarvest: {
      achievement: "",
      experience: "",
      message: "",
    },
  };
}

export function AimOfYearDashboard({ seed }: { seed: AimOfYearSeed }) {
  const [blueprints, setBlueprints] = useState<Record<number, YearBlueprint>>(
    seed.blueprints
  );
  const availableYears = useMemo(
    () => Object.keys(blueprints).map(Number).sort((a, b) => a - b),
    [blueprints]
  );
  const [selectedYear, setSelectedYear] = useState<number>(seed.currentYear);
  const [yearWindowStart, setYearWindowStart] = useState<number>(() => {
    const initialYears = Object.keys(seed.blueprints)
      .map(Number)
      .sort((a, b) => a - b);
    const idx = initialYears.indexOf(seed.currentYear);
    return idx >= 0 ? idx : 0;
  });
  const activeBlueprint =
    blueprints[selectedYear] ?? createBlankLocalBlueprint(selectedYear);

  const [quarterFilter, setQuarterFilter] = useState<"All" | YearQuarter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<YearGoal | null>(null);

  const [editingManifesto, setEditingManifesto] = useState(false);
  const [wordDraft, setWordDraft] = useState(activeBlueprint.wordOfYear);
  const [mantraDraft, setMantraDraft] = useState(activeBlueprint.northStarMantra);

  const [newAntiGoal, setNewAntiGoal] = useState("");
  const [inOutTab, setInOutTab] = useState<"in" | "out">("in");
  const [newInOutText, setNewInOutText] = useState("");
  const idSeqRef = useRef(1);

  function updateBlueprint(updater: (prev: YearBlueprint) => YearBlueprint) {
    setBlueprints((prev) => ({
      ...prev,
      [selectedYear]: updater(
        prev[selectedYear] ?? createBlankLocalBlueprint(selectedYear)
      ),
    }));
  }

  function handleSelectYear(year: number) {
    setSelectedYear(year);
    const bp = blueprints[year] ?? createBlankLocalBlueprint(year);
    setWordDraft(bp.wordOfYear);
    setMantraDraft(bp.northStarMantra);
    setEditingManifesto(false);
    setQuarterFilter("All");
  }

  const MAX_FUTURE_YEARS = 10;
  const maxAllowedYear = seed.currentYear + 10;
  const futureYearsCount = availableYears.filter(
    (y) => y > seed.currentYear
  ).length;

  const addableYears = useMemo(() => {
    const years: number[] = [];
    for (let y = seed.currentYear; y <= maxAllowedYear; y++) {
      if (!availableYears.includes(y)) {
        years.push(y);
      }
    }
    return years;
  }, [availableYears, seed.currentYear, maxAllowedYear]);

  const canAddMoreYears =
    futureYearsCount < MAX_FUTURE_YEARS && addableYears.length > 0;

  const VISIBLE_YEAR_COUNT = 3;
  const maxWindowStart = Math.max(0, availableYears.length - VISIBLE_YEAR_COUNT);
  const clampedWindowStart = Math.min(yearWindowStart, maxWindowStart);
  const visibleYears = availableYears.slice(
    clampedWindowStart,
    clampedWindowStart + VISIBLE_YEAR_COUNT
  );

  async function handleAddYear(targetYear?: number) {
    if (futureYearsCount >= MAX_FUTURE_YEARS) {
      toast.error(`You can plan at most ${MAX_FUTURE_YEARS} future years.`);
      return;
    }

    const nextYear = targetYear ?? addableYears[0];
    if (
      !nextYear ||
      nextYear < seed.currentYear ||
      nextYear > maxAllowedYear
    ) {
      toast.error(
        `Selectable years are limited to ${seed.currentYear}–${maxAllowedYear}.`
      );
      return;
    }

    const nextYearsList = [...availableYears, nextYear].sort((a, b) => a - b);
    const addedIndex = nextYearsList.indexOf(nextYear);
    if (addedIndex >= VISIBLE_YEAR_COUNT) {
      setYearWindowStart(addedIndex - VISIBLE_YEAR_COUNT + 1);
    }

    setBlueprints((prev) => ({
      ...prev,
      [nextYear]: createBlankLocalBlueprint(nextYear),
    }));
    setSelectedYear(nextYear);
    setWordDraft("");
    setMantraDraft("");
    setEditingManifesto(true);

    if (seed.persistenceReady) {
      const res = await ensureYearBlueprintAction(nextYear);
      if (!res.success && res.error) {
        toast.error(res.error);
        return;
      }
    }
    toast.success(`Created ${nextYear} blueprint!`);
  }

  async function handleSaveManifesto() {
    const cleanWord = wordDraft.trim().toUpperCase();
    const cleanMantra = mantraDraft.trim();

    updateBlueprint((bp) => ({
      ...bp,
      wordOfYear: cleanWord,
      northStarMantra: cleanMantra,
    }));
    setWordDraft(cleanWord);
    setMantraDraft(cleanMantra);
    setEditingManifesto(false);

    if (seed.persistenceReady) {
      const res = await updateManifestoAction({
        year: selectedYear,
        wordOfYear: cleanWord,
        northStarMantra: cleanMantra,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to save North Star.");
        return;
      }
    }
    toast.success(`${selectedYear} North Star saved!`);
  }

  async function handleAddAntiGoal() {
    const trimmed = newAntiGoal.trim();
    if (!trimmed) return;
    const nextAntiGoals = [...activeBlueprint.antiGoals, trimmed];
    updateBlueprint((bp) => ({
      ...bp,
      antiGoals: nextAntiGoals,
    }));
    setNewAntiGoal("");

    if (seed.persistenceReady) {
      const res = await updateAntiGoalsAction({
        year: selectedYear,
        antiGoals: nextAntiGoals,
      });
      if (!res.success) toast.error(res.error ?? "Failed to save anti-goal.");
    }
  }

  async function handleRemoveAntiGoal(index: number) {
    const nextAntiGoals = activeBlueprint.antiGoals.filter((_, i) => i !== index);
    updateBlueprint((bp) => ({
      ...bp,
      antiGoals: nextAntiGoals,
    }));

    if (seed.persistenceReady) {
      const res = await updateAntiGoalsAction({
        year: selectedYear,
        antiGoals: nextAntiGoals,
      });
      if (!res.success) toast.error(res.error ?? "Failed to update anti-goals.");
    }
  }

  async function handleStepGoal(goalId: string, delta: number) {
    const target = activeBlueprint.goals.find((g) => g.id === goalId);
    if (!target) return;

    const nextVal = Math.max(
      0,
      Math.min(target.targetValue, target.currentValue + delta)
    );
    const nextMomentum: GoalMomentum =
      nextVal >= target.targetValue
        ? "achieved"
        : target.momentum === "achieved"
        ? "on_track"
        : target.momentum;

    updateBlueprint((bp) => ({
      ...bp,
      goals: bp.goals.map((g) =>
        g.id === goalId
          ? { ...g, currentValue: nextVal, momentum: nextMomentum }
          : g
      ),
    }));

    if (seed.persistenceReady) {
      const res = await updateYearGoalProgressAction({
        goalId,
        currentValue: nextVal,
        momentum: nextMomentum,
      });
      if (!res.success) toast.error(res.error ?? "Failed to update progress.");
    }
  }

  async function handleTogglePin(goalId: string) {
    const target = activeBlueprint.goals.find((g) => g.id === goalId);
    if (!target) return;
    const nowPinned = !target.pinnedToToday;

    updateBlueprint((bp) => ({
      ...bp,
      goals: bp.goals.map((g) =>
        g.id === goalId ? { ...g, pinnedToToday: nowPinned } : g
      ),
    }));

    if (seed.persistenceReady) {
      const res = await toggleYearGoalPinAction({
        goalId,
        pinnedToToday: nowPinned,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update pin state.");
        return;
      }
    }

    if (nowPinned) {
      toast.success(`Pinned "${target.title}" to Today's Focus!`);
    } else {
      toast.info(`Unpinned "${target.title}" from Today's Focus.`);
    }
  }

  async function handleDeleteGoal(goalId: string) {
    updateBlueprint((bp) => ({
      ...bp,
      goals: bp.goals.filter((g) => g.id !== goalId),
    }));

    if (seed.persistenceReady) {
      const res = await deleteYearGoalAction({ goalId });
      if (!res.success) {
        toast.error(res.error ?? "Failed to delete goal.");
        return;
      }
    }
    toast.info("Goal removed.");
  }

  async function handleSaveGoal(
    goalInput: Omit<YearGoal, "id">,
    editingGoalId?: string
  ) {
    if (editingGoalId) {
      updateBlueprint((bp) => ({
        ...bp,
        goals: bp.goals.map((g) =>
          g.id === editingGoalId ? { ...goalInput, id: editingGoalId } : g
        ),
      }));

      if (seed.persistenceReady) {
        const res = await updateYearGoalAction({
          goalId: editingGoalId,
          title: goalInput.title,
          whyItMatters: goalInput.whyItMatters,
          tier: goalInput.tier,
          pillar: goalInput.pillar,
          quarter: goalInput.quarter,
          targetValue: goalInput.targetValue,
          unit: goalInput.unit,
        });
        if (!res.success) {
          toast.error(res.error ?? "Failed to update goal.");
          return;
        }
      }
      toast.success(`Updated "${goalInput.title}"!`);
      return;
    }

    const tempId = `yg-temp-${idSeqRef.current++}`;
    updateBlueprint((bp) => ({
      ...bp,
      goals: [{ ...goalInput, id: tempId }, ...bp.goals],
    }));

    if (seed.persistenceReady) {
      const res = await createYearGoalAction({
        year: goalInput.year,
        title: goalInput.title,
        whyItMatters: goalInput.whyItMatters,
        tier: goalInput.tier,
        pillar: goalInput.pillar,
        quarter: goalInput.quarter,
        targetValue: goalInput.targetValue,
        unit: goalInput.unit,
      });
      if (!res.success || !res.data?.id) {
        toast.error(res.error ?? "Failed to save goal to database.");
        return;
      }
      const savedId = res.data.id;
      updateBlueprint((bp) => ({
        ...bp,
        goals: bp.goals.map((g) => (g.id === tempId ? { ...g, id: savedId } : g)),
      }));
    }

    toast.success(`Added "${goalInput.title}" to ${selectedYear}!`);
  }

  async function handleUpdatePillar(pillar: LifePillar, score: number) {
    updateBlueprint((bp) => ({
      ...bp,
      pillars: bp.pillars.map((p) =>
        p.pillar === pillar ? { ...p, currentScore: score } : p
      ),
    }));

    if (seed.persistenceReady) {
      await updatePillarScoreAction({
        year: selectedYear,
        pillar,
        currentScore: score,
      });
    }
  }

  async function handleAddInOut() {
    const trimmed = newInOutText.trim();
    if (!trimmed) return;
    const tempId = `io-temp-${idSeqRef.current++}`;

    updateBlueprint((bp) => ({
      ...bp,
      inOutItems: [
        { id: tempId, kind: inOutTab, text: trimmed, active: true },
        ...bp.inOutItems,
      ],
    }));
    setNewInOutText("");

    if (seed.persistenceReady) {
      const res = await addInOutItemAction({
        year: selectedYear,
        kind: inOutTab,
        text: trimmed,
      });
      if (!res.success || !res.data?.id) {
        toast.error(res.error ?? "Failed to save item.");
        return;
      }
      const savedId = res.data.id;
      updateBlueprint((bp) => ({
        ...bp,
        inOutItems: bp.inOutItems.map((i) =>
          i.id === tempId ? { ...i, id: savedId } : i
        ),
      }));
    }
  }

  async function handleToggleInOut(id: string) {
    const target = activeBlueprint.inOutItems.find((i) => i.id === id);
    if (!target) return;
    const nextActive = !target.active;

    updateBlueprint((bp) => ({
      ...bp,
      inOutItems: bp.inOutItems.map((item) =>
        item.id === id ? { ...item, active: nextActive } : item
      ),
    }));

    if (seed.persistenceReady) {
      await toggleInOutItemAction({ itemId: id, active: nextActive });
    }
  }

  async function handleUpdateCapsule(next: TimeCapsule) {
    updateBlueprint((bp) => ({
      ...bp,
      timeCapsule: next,
    }));

    if (seed.persistenceReady) {
      const res = await updateTimeCapsuleAction({
        year: selectedYear,
        letter: next.letter,
        isSealed: next.isSealed,
        sealedAt: next.sealedAt,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update Time Capsule.");
      }
    }
  }

  async function handleSaveHarvest(next: YearEndHarvest) {
    updateBlueprint((bp) => ({
      ...bp,
      yearEndHarvest: next,
    }));

    if (seed.persistenceReady) {
      const res = await updateYearEndHarvestAction({
        year: selectedYear,
        achievement: next.achievement,
        experience: next.experience,
        message: next.message,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to save Year-End reflection.");
        return;
      }
    }
    toast.success(`Saved ${selectedYear} Year-End Vault!`);
  }

  const filteredGoals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeBlueprint.goals.filter((g) => {
      if (quarterFilter !== "All" && g.quarter !== quarterFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.whyItMatters.toLowerCase().includes(q) ||
        g.pillar.toLowerCase().includes(q)
      );
    });
  }, [activeBlueprint.goals, quarterFilter, searchQuery]);

  const totalGoals = activeBlueprint.goals.length;
  const achievedGoals = activeBlueprint.goals.filter(
    (g) => g.momentum === "achieved" || g.currentValue >= g.targetValue
  ).length;
  const overallGoalProgress =
    totalGoals === 0
      ? 0
      : Math.round(
          (activeBlueprint.goals.reduce(
            (sum, g) => sum + Math.min(1, g.currentValue / g.targetValue),
            0
          ) /
            totalGoals) *
            100
        );

  const isCurrentYear = selectedYear === seed.currentYear;
  const yearElapsedPct = isCurrentYear
    ? Math.round((seed.dayOfYear / seed.totalDaysInYear) * 100)
    : selectedYear < seed.currentYear
    ? 100
    : 0;
  const daysRemaining = isCurrentYear
    ? Math.max(0, seed.totalDaysInYear - seed.dayOfYear)
    : selectedYear > seed.currentYear
    ? 365
    : 0;

  return (
    <div className="space-y-6">
      {!seed.persistenceReady && (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-foreground">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p>
            <strong>Database table setup pending:</strong> Apply migration{" "}
            <code className="font-mono">20261129000007_aim_of_year.sql</code>{" "}
            to your Supabase database so your Aim of the Year goals, pillars,
            and time capsule persist permanently across sessions.
          </p>
        </div>
      )}

      {/* Top Year Command Banner */}
      <Card className="border-border/80 bg-surface overflow-hidden">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">
                  <Compass className="h-3.5 w-3.5" />
                  Aim of the Year
                </span>

                <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
                  {availableYears.length > VISIBLE_YEAR_COUNT && (
                    <button
                      type="button"
                      onClick={() =>
                        setYearWindowStart((prev) => Math.max(0, prev - 1))
                      }
                      disabled={clampedWindowStart === 0}
                      aria-label="Show earlier years"
                      className="rounded-md p-1 text-muted-foreground hover:text-foreground disabled:opacity-35 disabled:pointer-events-none"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {visibleYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => handleSelectYear(yr)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        yr === selectedYear
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {yr}
                    </button>
                  ))}

                  {availableYears.length > VISIBLE_YEAR_COUNT && (
                    <button
                      type="button"
                      onClick={() =>
                        setYearWindowStart((prev) =>
                          Math.min(maxWindowStart, prev + 1)
                        )
                      }
                      disabled={clampedWindowStart >= maxWindowStart}
                      aria-label="Show remaining years"
                      className="rounded-md p-1 text-muted-foreground hover:text-foreground disabled:opacity-35 disabled:pointer-events-none"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {canAddMoreYears ? (
                    <select
                      aria-label="Add year between current year and 10 years ahead"
                      value=""
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val) void handleAddYear(val);
                      }}
                      className="rounded-md bg-transparent px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none cursor-pointer"
                    >
                      <option value="" disabled>
                        + Year ({futureYearsCount}/{MAX_FUTURE_YEARS})
                      </option>
                      {addableYears.map((yr) => (
                        <option key={yr} value={yr} className="bg-surface text-foreground">
                          Add {yr}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="px-2 py-1 text-[11px] text-muted-foreground">
                      Max {MAX_FUTURE_YEARS} future yrs
                    </span>
                  )}
                </div>

                {activeBlueprint.wordOfYear && (
                  <Badge className="border-warning/30 bg-warning/15 text-warning font-semibold tracking-wider">
                    WORD: {activeBlueprint.wordOfYear}
                  </Badge>
                )}

                <IndianDateTime initialDateLabel={seed.todayLabel} />
              </div>

              {editingManifesto ? (
                <div className="space-y-2.5 pt-1">
                  <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
                    <Input
                      value={wordDraft}
                      onChange={(e) => setWordDraft(e.target.value)}
                      placeholder="Word of the Year (e.g. CLARITY)"
                      className="font-semibold uppercase"
                    />
                    <Input
                      value={mantraDraft}
                      onChange={(e) => setMantraDraft(e.target.value)}
                      placeholder="Your 1-sentence North Star mantra for this year..."
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleSaveManifesto}
                      className="gap-1.5"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save North Star
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingManifesto(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                      {selectedYear} Mission Blueprint
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                      {activeBlueprint.northStarMantra
                        ? `"${activeBlueprint.northStarMantra}"`
                        : `Define your ${selectedYear} Word of the Year and 1-sentence North Star mantra.`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Edit word of the year and mantra"
                    onClick={() => {
                      setWordDraft(activeBlueprint.wordOfYear);
                      setMantraDraft(activeBlueprint.northStarMantra);
                      setEditingManifesto(true);
                    }}
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {/* Anti-Goals / Non-Negotiables */}
              <div className="pt-1">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Ban className="h-3.5 w-3.5 text-destructive" />
                  Anti-Goals — Who I Refuse to Be in {selectedYear}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {activeBlueprint.antiGoals.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/8 px-3 py-1 text-xs text-foreground"
                    >
                      {item}
                      <button
                        type="button"
                        onClick={() => handleRemoveAntiGoal(idx)}
                        aria-label={`Remove anti-goal ${item}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddAntiGoal();
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <Input
                      value={newAntiGoal}
                      onChange={(e) => setNewAntiGoal(e.target.value)}
                      placeholder="+ Add boundary (press Enter)..."
                      className="h-7 w-52 rounded-full text-xs px-3"
                    />
                  </form>
                </div>
              </div>
            </div>

            {/* Live Year Countdown & Overall Scoreboard */}
            <div className="w-full lg:w-72 shrink-0 rounded-2xl border border-border/80 bg-background/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5 text-primary" />
                  Year Clock
                </span>
                <span className="text-xs font-semibold text-foreground">
                  {daysRemaining} days left
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${yearElapsedPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {isCurrentYear
                    ? `Day ${seed.dayOfYear} of ${seed.totalDaysInYear}`
                    : "Planned Year"}
                </span>
                <span>{yearElapsedPct}% elapsed</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                <div className="rounded-xl bg-surface p-2.5 border border-border/60">
                  <p className="text-[11px] text-muted-foreground">
                    Goal Progress
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-primary">
                    {overallGoalProgress}%
                  </p>
                </div>
                <div className="rounded-xl bg-surface p-2.5 border border-border/60">
                  <p className="text-[11px] text-muted-foreground">Achieved</p>
                  <p className="mt-0.5 text-lg font-bold text-success">
                    {achievedGoals}/{totalGoals}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main 2-Column Workspace */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: Quarterly War-Map + Moonshots, Targeted Goals & Agendas */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUARTER_FILTERS.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => setQuarterFilter(q.value)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                    quarterFilter === q.value
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-surface border border-border/80 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-48">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search goals..."
                  className="h-8.5 pl-8 text-xs"
                />
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingGoal(null);
                  setCreateOpen(true);
                }}
                className="gap-1.5 shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add Goal
              </Button>
            </div>
          </div>

          {filteredGoals.length === 0 ? (
            <Card className="border-dashed border-border bg-surface/60">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Target className="h-8 w-8 text-muted-foreground/60 mb-2" />
                <p className="text-sm font-medium">
                  {totalGoals === 0
                    ? `No ${selectedYear} goals or agendas added yet`
                    : "No goals match this quarter or search filter"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add your own Moonshots, Targeted Goals, or Year Agendas—saved
                  directly to your database.
                </p>
                <Button
                  size="sm"
                  className="mt-4 gap-1.5"
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Create {selectedYear} Goal
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredGoals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.currentValue / goal.targetValue) * 100)
                );
                const tierMeta = TIER_STYLES[goal.tier];
                const momentumMeta = MOMENTUM_STYLES[goal.momentum];

                return (
                  <Card
                    key={goal.id}
                    className={cn(
                      "border-border/80 bg-surface transition-shadow hover:shadow-sm flex flex-col justify-between",
                      goal.pinnedToToday && "ring-1 ring-primary/40"
                    )}
                  >
                    <CardHeader className="pb-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn("text-[11px]", tierMeta.className)}
                          >
                            {goal.tier === "moonshot" && (
                              <Rocket className="mr-1 h-3 w-3" />
                            )}
                            {tierMeta.label}
                          </Badge>
                          <Badge variant="outline" className="text-[11px]">
                            {goal.quarter}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                          <Badge
                            className={cn("text-[11px]", momentumMeta.className)}
                          >
                            {momentumMeta.label}
                          </Badge>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Edit goal"
                            className="h-6 w-6 text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              setEditingGoal(goal);
                              setCreateOpen(true);
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Delete goal"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteGoal(goal.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      <div>
                        <CardTitle className="text-base leading-snug">
                          {goal.title}
                        </CardTitle>
                        <CardDescription className="mt-1 text-xs leading-relaxed">
                          {goal.whyItMatters}
                        </CardDescription>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3 pt-0">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            {goal.pillar}
                          </span>
                          <span className="font-semibold text-foreground">
                            {goal.currentValue} / {goal.targetValue} {goal.unit}{" "}
                            ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              pct >= 100 ? "bg-success" : "bg-primary"
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label="Decrease progress"
                            className="h-7 w-7"
                            onClick={() => handleStepGoal(goal.id, -1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label="Increase progress"
                            className="h-7 w-7"
                            onClick={() => handleStepGoal(goal.id, 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          variant={goal.pinnedToToday ? "default" : "ghost"}
                          onClick={() => handleTogglePin(goal.id)}
                          className="h-7 gap-1.5 text-xs"
                        >
                          <Pin className="h-3 w-3" />
                          {goal.pinnedToToday ? "Pinned to Today" : "Pin to Today"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Life Wheel Radar + Ins & Outs Matrix + Time Capsule */}
        <div className="space-y-5">
          {/* 6-Pillar Life Balance Radar */}
          <Card className="border-border/80 bg-surface">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-primary" />
                6-Pillar Life Balance
              </CardTitle>
              <CardDescription className="text-xs">
                Teal = Current Pulse · Amber dashed = {selectedYear} Target
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <LifeRadarChart pillars={activeBlueprint.pillars} />
              <div className="space-y-2 pt-1">
                {activeBlueprint.pillars.map((p) => (
                  <div
                    key={p.pillar}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-muted-foreground w-28">
                      {p.pillar}
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={p.currentScore}
                      aria-label={`${p.pillar} current score`}
                      onChange={(e) =>
                        handleUpdatePillar(p.pillar, Number(e.target.value))
                      }
                      className="flex-1 accent-primary cursor-pointer"
                    />
                    <span className="w-10 text-right font-mono text-[11px] font-medium">
                      {p.currentScore}/{p.targetScore}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Ins & Outs Matrix */}
          <Card className="border-border/80 bg-surface">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-warning" />
                  {selectedYear} Ins &amp; Outs
                </CardTitle>
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                  <button
                    type="button"
                    onClick={() => setInOutTab("in")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                      inOutTab === "in"
                        ? "bg-success/15 text-success"
                        : "text-muted-foreground"
                    )}
                  >
                    What&apos;s IN
                  </button>
                  <button
                    type="button"
                    onClick={() => setInOutTab("out")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                      inOutTab === "out"
                        ? "bg-destructive/15 text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    What&apos;s OUT
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddInOut();
                }}
                className="flex gap-1.5"
              >
                <Input
                  value={newInOutText}
                  onChange={(e) => setNewInOutText(e.target.value)}
                  placeholder={
                    inOutTab === "in"
                      ? "Habit or focus to adopt..."
                      : "Distraction to drop..."
                  }
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" className="h-8 px-2.5">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </form>

              {activeBlueprint.inOutItems.filter(
                (item) => item.kind === inOutTab
              ).length === 0 ? (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  No &ldquo;{inOutTab === "in" ? "What's IN" : "What's OUT"}
                  &rdquo; items added yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {activeBlueprint.inOutItems
                    .filter((item) => item.kind === inOutTab)
                    .map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleToggleInOut(item.id)}
                          className={cn(
                            "flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                            item.active
                              ? "border-border/80 bg-background/70 text-foreground"
                              : "border-border/40 bg-muted/30 text-muted-foreground line-through"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 h-2 w-2 shrink-0 rounded-full",
                              inOutTab === "in"
                                ? "bg-success"
                                : "bg-destructive"
                            )}
                          />
                          <span className="leading-snug">{item.text}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Time Capsule */}
          <TimeCapsuleCard
            key={`capsule-${selectedYear}`}
            year={selectedYear}
            currentYear={seed.currentYear}
            todayIso={seed.todayIso}
            capsule={activeBlueprint.timeCapsule}
            onUpdate={handleUpdateCapsule}
          />

          {/* Year-End Harvest Vault (Unlocks only on Dec 31) */}
          <YearEndHarvestCard
            key={`harvest-${selectedYear}`}
            year={selectedYear}
            todayIso={seed.todayIso}
            harvest={activeBlueprint.yearEndHarvest}
            onSave={handleSaveHarvest}
          />
        </div>
      </div>

      {(createOpen || Boolean(editingGoal)) && (
        <GoalCreateDialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) setEditingGoal(null);
          }}
          year={selectedYear}
          editingGoal={editingGoal}
          onSave={handleSaveGoal}
        />
      )}
    </div>
  );
}
