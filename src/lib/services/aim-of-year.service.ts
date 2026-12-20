import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  LIFE_PILLARS,
  type AimOfYearRepository,
  type AimOfYearSeed,
  type GoalMomentum,
  type GoalTier,
  type InOutItem,
  type LifePillar,
  type LifePillarScore,
  type YearBlueprint,
  type YearGoal,
  type YearQuarter,
} from "@/types/aim-of-year";

export function createEmptyBlueprint(year: number): YearBlueprint {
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

interface BlueprintRow {
  id: string;
  year: number;
  word_of_year: string;
  north_star_mantra: string;
  anti_goals: string[];
  time_capsule_letter: string;
  time_capsule_sealed: boolean;
  time_capsule_sealed_at: string | null;
  year_end_achievement?: string | null;
  year_end_experience?: string | null;
  year_end_message?: string | null;
}

const BASE_BLUEPRINT_COLUMNS =
  "id, year, word_of_year, north_star_mantra, anti_goals, time_capsule_letter, time_capsule_sealed, time_capsule_sealed_at";
const FULL_BLUEPRINT_COLUMNS = `${BASE_BLUEPRINT_COLUMNS}, year_end_achievement, year_end_experience, year_end_message`;

interface PillarRow {
  blueprint_id: string;
  pillar: LifePillar;
  current_score: number;
  target_score: number;
}

interface GoalRow {
  id: string;
  blueprint_id: string;
  year: number;
  title: string;
  why_it_matters: string;
  tier: GoalTier;
  pillar: LifePillar;
  quarter: YearQuarter;
  current_value: number;
  target_value: number;
  unit: string;
  momentum: GoalMomentum;
  pinned_to_today: boolean;
}

interface InOutRow {
  id: string;
  blueprint_id: string;
  kind: "in" | "out";
  text: string;
  active: boolean;
}

class SupabaseAimOfYearRepository implements AimOfYearRepository {
  async getAimOfYearSeed(
    userId: string,
    currentYear: number,
    todayIso: string,
    todayLabel: string,
    dayOfYear: number,
    totalDaysInYear: number
  ): Promise<AimOfYearSeed> {
    if (!isSupabaseConfigured()) {
      return {
        currentYear,
        todayIso,
        todayLabel,
        dayOfYear,
        totalDaysInYear,
        persistenceReady: false,
        blueprints: {
          [currentYear]: createEmptyBlueprint(currentYear),
          [currentYear + 1]: createEmptyBlueprint(currentYear + 1),
        },
      };
    }

    const supabase = await createClient();

    let { data: existingBlueprints, error: bpError } = await supabase
      .from("year_blueprints")
      .select(FULL_BLUEPRINT_COLUMNS)
      .eq("user_id", userId)
      .order("year", { ascending: true });

    // Graceful fallback if migration 000008 (harvest columns) is not applied yet
    if (bpError && bpError.message.toLowerCase().includes("year_end_")) {
      const fallback = await supabase
        .from("year_blueprints")
        .select(BASE_BLUEPRINT_COLUMNS)
        .eq("user_id", userId)
        .order("year", { ascending: true });
      existingBlueprints = fallback.data as typeof existingBlueprints;
      bpError = fallback.error;
    }

    // If migration 000007 has not been applied to Supabase yet, return clean empty state.
    if (bpError) {
      return {
        currentYear,
        todayIso,
        todayLabel,
        dayOfYear,
        totalDaysInYear,
        persistenceReady: false,
        blueprints: {
          [currentYear]: createEmptyBlueprint(currentYear),
          [currentYear + 1]: createEmptyBlueprint(currentYear + 1),
        },
      };
    }

    let blueprintRows = (existingBlueprints ?? []) as BlueprintRow[];

    // Ensure currentYear and currentYear + 1 exist by default (future cap only counts year > currentYear).
    const defaultYears = [currentYear, currentYear + 1];
    for (const yr of defaultYears) {
      if (!blueprintRows.some((bp) => bp.year === yr)) {
        const { data: inserted } = await supabase
          .from("year_blueprints")
          .upsert(
            { user_id: userId, year: yr },
            { onConflict: "user_id,year", ignoreDuplicates: true }
          )
          .select(
            "id, year, word_of_year, north_star_mantra, anti_goals, time_capsule_letter, time_capsule_sealed, time_capsule_sealed_at"
          )
          .maybeSingle();

        if (inserted) {
          const insertedRow = inserted as BlueprintRow;
          blueprintRows = [...blueprintRows, insertedRow].sort(
            (a, b) => a.year - b.year
          );

          await supabase.from("year_pillar_scores").upsert(
            LIFE_PILLARS.map((pillar) => ({
              user_id: userId,
              blueprint_id: insertedRow.id,
              pillar,
              current_score: 5,
              target_score: 8,
            })),
            { onConflict: "blueprint_id,pillar", ignoreDuplicates: true }
          );
        }
      }
    }

    if (blueprintRows.length === 0) {
      return {
        currentYear,
        todayIso,
        todayLabel,
        dayOfYear,
        totalDaysInYear,
        persistenceReady: true,
        blueprints: {
          [currentYear]: createEmptyBlueprint(currentYear),
        },
      };
    }

    const [{ data: pillarRows }, { data: goalRows }, { data: inOutRows }] =
      await Promise.all([
        supabase
          .from("year_pillar_scores")
          .select("blueprint_id, pillar, current_score, target_score")
          .eq("user_id", userId),
        supabase
          .from("year_goals")
          .select(
            "id, blueprint_id, year, title, why_it_matters, tier, pillar, quarter, current_value, target_value, unit, momentum, pinned_to_today"
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("year_in_out_items")
          .select("id, blueprint_id, kind, text, active")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ]);

    const typedPillars = (pillarRows ?? []) as PillarRow[];
    const typedGoals = (goalRows ?? []) as GoalRow[];
    const typedInOut = (inOutRows ?? []) as InOutRow[];

    const blueprints: Record<number, YearBlueprint> = {};

    for (const bp of blueprintRows) {
      const bpPillars = typedPillars.filter((p) => p.blueprint_id === bp.id);
      const pillars: LifePillarScore[] = LIFE_PILLARS.map((pillarName) => {
        const match = bpPillars.find((p) => p.pillar === pillarName);
        return {
          pillar: pillarName,
          currentScore: match?.current_score ?? 5,
          targetScore: match?.target_score ?? 8,
        };
      });

      const goals: YearGoal[] = typedGoals
        .filter((g) => g.blueprint_id === bp.id)
        .map((g) => ({
          id: g.id,
          year: g.year,
          title: g.title,
          whyItMatters: g.why_it_matters,
          tier: g.tier,
          pillar: g.pillar,
          quarter: g.quarter,
          currentValue: g.current_value,
          targetValue: g.target_value,
          unit: g.unit,
          momentum: g.momentum,
          pinnedToToday: g.pinned_to_today,
        }));

      const inOutItems: InOutItem[] = typedInOut
        .filter((item) => item.blueprint_id === bp.id)
        .map((item) => ({
          id: item.id,
          kind: item.kind,
          text: item.text,
          active: item.active,
        }));

      blueprints[bp.year] = {
        id: bp.id,
        year: bp.year,
        wordOfYear: bp.word_of_year,
        northStarMantra: bp.north_star_mantra,
        antiGoals: bp.anti_goals ?? [],
        pillars,
        goals,
        inOutItems,
        timeCapsule: {
          letter: bp.time_capsule_letter,
          isSealed: bp.time_capsule_sealed,
          sealedAt: bp.time_capsule_sealed_at,
          unlockDateLabel: `Dec 31, ${bp.year}`,
        },
        yearEndHarvest: {
          achievement: bp.year_end_achievement ?? "",
          experience: bp.year_end_experience ?? "",
          message: bp.year_end_message ?? "",
        },
      };
    }

    return {
      currentYear,
      todayIso,
      todayLabel,
      dayOfYear,
      totalDaysInYear,
      persistenceReady: true,
      blueprints,
    };
  }
}

export const aimOfYearService: AimOfYearRepository =
  new SupabaseAimOfYearRepository();
