"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { createClient } from "@/lib/supabase/server";
import {
  LIFE_PILLARS,
  type GoalMomentum,
  type GoalTier,
  type LifePillar,
  type YearQuarter,
} from "@/types/aim-of-year";

export interface ActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

const MAX_FUTURE_YEARS = 10;
const MAX_YEARS_AHEAD = 10;

async function getOrCreateBlueprintId(
  userId: string,
  year: number
): Promise<{ blueprintId: string | null; error?: string }> {
  const currentYear = new Date().getFullYear();

  const supabase = await createClient();

  const { data: existing, error: selectError } = await supabase
    .from("year_blueprints")
    .select("id")
    .eq("user_id", userId)
    .eq("year", year)
    .maybeSingle();

  if (selectError) {
    return {
      blueprintId: null,
      error:
        "Aim of the Year tables are not yet deployed in Supabase. Apply migration 000007 first.",
    };
  }

  if (existing?.id) {
    return { blueprintId: existing.id as string };
  }

  if (year < currentYear || year > currentYear + MAX_YEARS_AHEAD) {
    return {
      blueprintId: null,
      error: `New years must be between ${currentYear} and ${currentYear + MAX_YEARS_AHEAD}.`,
    };
  }

  const { count } = await supabase
    .from("year_blueprints")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gt("year", currentYear);

  if ((count ?? 0) >= MAX_FUTURE_YEARS) {
    return {
      blueprintId: null,
      error: `You can plan at most ${MAX_FUTURE_YEARS} future years ahead.`,
    };
  }

  const { data: created, error: insertError } = await supabase
    .from("year_blueprints")
    .insert({ user_id: userId, year })
    .select("id")
    .single();

  if (insertError || !created?.id) {
    return {
      blueprintId: null,
      error: insertError?.message ?? "Unable to create year blueprint.",
    };
  }

  const blueprintId = created.id as string;
  await supabase.from("year_pillar_scores").upsert(
    LIFE_PILLARS.map((pillar) => ({
      user_id: userId,
      blueprint_id: blueprintId,
      pillar,
      current_score: 5,
      target_score: 8,
    })),
    { onConflict: "blueprint_id,pillar", ignoreDuplicates: true }
  );

  return { blueprintId };
}

export async function ensureYearBlueprintAction(
  year: number
): Promise<ActionResult<{ blueprintId: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(user.id, year);
  if (!blueprintId) {
    return { success: false, error };
  }
  revalidatePath("/aim-of-year");
  return { success: true, data: { blueprintId } };
}

export async function updateManifestoAction(input: {
  year: number;
  wordOfYear: string;
  northStarMantra: string;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { error: updateError } = await supabase
    .from("year_blueprints")
    .update({
      word_of_year: input.wordOfYear.trim().toUpperCase(),
      north_star_mantra: input.northStarMantra.trim(),
    })
    .eq("id", blueprintId)
    .eq("user_id", user.id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function updateAntiGoalsAction(input: {
  year: number;
  antiGoals: string[];
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { error: updateError } = await supabase
    .from("year_blueprints")
    .update({ anti_goals: input.antiGoals })
    .eq("id", blueprintId)
    .eq("user_id", user.id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function createYearGoalAction(input: {
  year: number;
  title: string;
  whyItMatters: string;
  tier: GoalTier;
  pillar: LifePillar;
  quarter: YearQuarter;
  targetValue: number;
  unit: string;
}): Promise<ActionResult<{ id: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { data, error: insertError } = await supabase
    .from("year_goals")
    .insert({
      user_id: user.id,
      blueprint_id: blueprintId,
      year: input.year,
      title: input.title.trim(),
      why_it_matters: input.whyItMatters.trim(),
      tier: input.tier,
      pillar: input.pillar,
      quarter: input.quarter,
      current_value: 0,
      target_value: input.targetValue,
      unit: input.unit.trim(),
      momentum: "on_track",
      pinned_to_today: false,
    })
    .select("id")
    .single();

  if (insertError || !data?.id) {
    return {
      success: false,
      error: insertError?.message ?? "Unable to save goal.",
    };
  }
  revalidatePath("/aim-of-year");
  return { success: true, data: { id: data.id as string } };
}

export async function updateYearGoalAction(input: {
  goalId: string;
  title: string;
  whyItMatters: string;
  tier: GoalTier;
  pillar: LifePillar;
  quarter: YearQuarter;
  targetValue: number;
  unit: string;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("year_goals")
    .select("current_value")
    .eq("id", input.goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  const currentVal = (existing?.current_value as number | undefined) ?? 0;
  const clampedCurrent = Math.min(currentVal, input.targetValue);
  const momentum: GoalMomentum =
    clampedCurrent >= input.targetValue ? "achieved" : "on_track";

  const { error } = await supabase
    .from("year_goals")
    .update({
      title: input.title.trim(),
      why_it_matters: input.whyItMatters.trim(),
      tier: input.tier,
      pillar: input.pillar,
      quarter: input.quarter,
      current_value: clampedCurrent,
      target_value: input.targetValue,
      unit: input.unit.trim(),
      momentum,
    })
    .eq("id", input.goalId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function updateYearGoalProgressAction(input: {
  goalId: string;
  currentValue: number;
  momentum: GoalMomentum;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();
  const { error } = await supabase
    .from("year_goals")
    .update({
      current_value: input.currentValue,
      momentum: input.momentum,
    })
    .eq("id", input.goalId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function toggleYearGoalPinAction(input: {
  goalId: string;
  pinnedToToday: boolean;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();
  const { error } = await supabase
    .from("year_goals")
    .update({ pinned_to_today: input.pinnedToToday })
    .eq("id", input.goalId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function deleteYearGoalAction(input: {
  goalId: string;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();
  const { error } = await supabase
    .from("year_goals")
    .delete()
    .eq("id", input.goalId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function updatePillarScoreAction(input: {
  year: number;
  pillar: LifePillar;
  currentScore: number;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { error: upsertError } = await supabase
    .from("year_pillar_scores")
    .upsert(
      {
        user_id: user.id,
        blueprint_id: blueprintId,
        pillar: input.pillar,
        current_score: input.currentScore,
        target_score: 8,
      },
      { onConflict: "blueprint_id,pillar" }
    );

  if (upsertError) return { success: false, error: upsertError.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function addInOutItemAction(input: {
  year: number;
  kind: "in" | "out";
  text: string;
}): Promise<ActionResult<{ id: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { data, error: insertError } = await supabase
    .from("year_in_out_items")
    .insert({
      user_id: user.id,
      blueprint_id: blueprintId,
      kind: input.kind,
      text: input.text.trim(),
      active: true,
    })
    .select("id")
    .single();

  if (insertError || !data?.id) {
    return {
      success: false,
      error: insertError?.message ?? "Unable to save item.",
    };
  }
  revalidatePath("/aim-of-year");
  return { success: true, data: { id: data.id as string } };
}

export async function toggleInOutItemAction(input: {
  itemId: string;
  active: boolean;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();
  const { error } = await supabase
    .from("year_in_out_items")
    .update({ active: input.active })
    .eq("id", input.itemId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function updateTimeCapsuleAction(input: {
  year: number;
  letter: string;
  isSealed: boolean;
  sealedAt: string | null;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const now = new Date();
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const currentYear = Number(todayIso.slice(0, 4));

  if (input.year > currentYear) {
    return {
      success: false,
      error: `${input.year} Time Capsule opens on Jan 1, ${input.year}.`,
    };
  }

  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  if (!input.isSealed && todayIso < `${input.year}-12-31`) {
    const { data: existing } = await supabase
      .from("year_blueprints")
      .select("time_capsule_sealed")
      .eq("id", blueprintId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing?.time_capsule_sealed) {
      return {
        success: false,
        error: `Time Capsule is locked until Dec 31, ${input.year}.`,
      };
    }
  }

  const { error: updateError } = await supabase
    .from("year_blueprints")
    .update({
      time_capsule_letter: input.letter,
      time_capsule_sealed: input.isSealed,
      time_capsule_sealed_at: input.sealedAt,
    })
    .eq("id", blueprintId)
    .eq("user_id", user.id);

  if (updateError) return { success: false, error: updateError.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}

export async function updateYearEndHarvestAction(input: {
  year: number;
  achievement: string;
  experience: string;
  message: string;
}): Promise<ActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  if (todayIso < `${input.year}-12-31`) {
    return {
      success: false,
      error: `Year-End Reflection unlocks on Dec 31, ${input.year}.`,
    };
  }

  const { blueprintId, error } = await getOrCreateBlueprintId(
    user.id,
    input.year
  );
  if (!blueprintId) return { success: false, error };

  const supabase = await createClient();
  const { error: updateError } = await supabase
    .from("year_blueprints")
    .update({
      year_end_achievement: input.achievement.trim(),
      year_end_experience: input.experience.trim(),
      year_end_message: input.message.trim(),
    })
    .eq("id", blueprintId)
    .eq("user_id", user.id);

  if (updateError) return { success: false, error: updateError.message };
  revalidatePath("/aim-of-year");
  return { success: true };
}
