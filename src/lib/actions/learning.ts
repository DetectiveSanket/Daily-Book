"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  mapCategoryRow,
  mapDomainRow,
  mapJournalEntryRow,
  mapLearningItemRow,
  mapReferenceRow,
} from "@/lib/services/learning.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateInTimezone } from "@/lib/utils/date";
import {
  composeJournalContent,
  getDescendantCategoryIds,
  STARTER_DOMAINS,
} from "@/lib/utils/learning-metrics";
import {
  createCategorySchema,
  createDomainSchema,
  createLearningItemSchema,
  saveJournalEntrySchema,
  saveReferenceSchema,
  updateCategorySchema,
  updateDomainSchema,
  updateLearningItemSchema,
  type CreateCategoryInput,
  type CreateDomainInput,
  type CreateLearningItemInput,
  type SaveJournalEntryInput,
  type SaveReferenceInput,
  type UpdateCategoryInput,
  type UpdateDomainInput,
  type UpdateLearningItemInput,
} from "@/lib/validations/learning";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningJournalEntryRecord,
  LearningReferenceRecord,
} from "@/types/learning";

export interface LearningActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

function isMissingColumnError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("schema cache") ||
    (lower.includes("column") && lower.includes("does not exist"))
  );
}

function revalidateLearningPaths() {
  revalidatePath("/learning");
  revalidatePath("/tasks");
  revalidatePath("/home");
  revalidatePath("/analytics");
  revalidatePath("/reports");
}

// ============================================================================
// Domains
// ============================================================================

export async function createDomainAction(
  input: CreateDomainInput
): Promise<LearningActionResult<DomainRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createDomainSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid domain details.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("domains")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error:
        error?.code === "23505"
          ? "A domain with this name already exists."
          : error?.message ?? "Failed to create domain.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapDomainRow(data) };
}

export async function updateDomainAction(
  input: UpdateDomainInput
): Promise<LearningActionResult<DomainRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateDomainSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid domain details.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("domains")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error:
        error?.code === "23505"
          ? "A domain with this name already exists."
          : error?.message ?? "Failed to update domain.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapDomainRow(data) };
}

export async function deleteDomainAction(
  domainId: string
): Promise<LearningActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("domains")
    .delete()
    .eq("id", domainId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateLearningPaths();
  return { success: true };
}

export async function seedStarterDomainsAction(): Promise<
  LearningActionResult<{
    domains: DomainRecord[];
    categories: CategoryRecord[];
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: existingDomains } = await supabase
    .from("domains")
    .select("id, name")
    .eq("user_id", user.id)
    .is("archived_at", null);

  const existingNames = new Set(
    (existingDomains ?? []).map((d) => d.name.trim().toLowerCase())
  );

  const createdDomains: DomainRecord[] = [];
  const createdCategories: CategoryRecord[] = [];
  let firstError: string | null = null;

  for (let i = 0; i < STARTER_DOMAINS.length; i += 1) {
    const starter = STARTER_DOMAINS[i];
    if (existingNames.has(starter.name.toLowerCase())) {
      continue;
    }

    const { data: domData, error: domError } = await supabase
      .from("domains")
      .insert({
        user_id: user.id,
        name: starter.name,
        description: starter.description,
        sort_order: i,
      })
      .select("*")
      .single();

    if (domError || !domData) {
      if (!firstError && domError) {
        firstError = domError.message;
      }
      continue;
    }
    const mappedDomain = mapDomainRow(domData);
    createdDomains.push(mappedDomain);

    for (let j = 0; j < starter.categories.length; j += 1) {
      const catName = starter.categories[j];
      const { data: catData } = await supabase
        .from("categories")
        .insert({
          user_id: user.id,
          domain_id: mappedDomain.id,
          name: catName,
          sort_order: j,
        })
        .select("*")
        .single();
      if (catData) {
        createdCategories.push(mapCategoryRow(catData));
      }
    }
  }

  if (createdDomains.length === 0 && firstError) {
    return {
      success: false,
      error: `Could not create starter domains: ${firstError}`,
    };
  }

  revalidateLearningPaths();
  return {
    success: true,
    data: { domains: createdDomains, categories: createdCategories },
  };
}

// ============================================================================
// Categories
// ============================================================================

export async function createCategoryAction(
  input: CreateCategoryInput
): Promise<LearningActionResult<CategoryRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details.",
    };
  }

  const supabase = await createClient();

  // Verify parent category belongs to the same domain if provided
  if (parsed.data.parentCategoryId) {
    const { data: parentCat } = await supabase
      .from("categories")
      .select("id, domain_id")
      .eq("id", parsed.data.parentCategoryId)
      .eq("user_id", user.id)
      .single();

    if (!parentCat || parentCat.domain_id !== parsed.data.domainId) {
      return {
        success: false,
        error: "Parent category must belong to the same domain.",
      };
    }
  }

  const payload: Record<string, unknown> = {
    user_id: user.id,
    domain_id: parsed.data.domainId,
    parent_category_id: parsed.data.parentCategoryId || null,
    name: parsed.data.name,
    description: parsed.data.description || null,
  };

  let { data, error } = await supabase
    .from("categories")
    .insert(payload)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackPayload = { ...payload };
    delete fallbackPayload.description;
    const retry = await supabase
      .from("categories")
      .insert(fallbackPayload)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to create category.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapCategoryRow(data) };
}

export async function updateCategoryAction(
  input: UpdateCategoryInput
): Promise<LearningActionResult<CategoryRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details.",
    };
  }

  const d = parsed.data;
  if (d.parentCategoryId === d.id) {
    return { success: false, error: "A category cannot be its own parent." };
  }

  const supabase = await createClient();

  if (d.parentCategoryId) {
    const { data: userCategories } = await supabase
      .from("categories")
      .select("*")
      .eq("user_id", user.id)
      .is("archived_at", null);

    const mapped = (userCategories ?? []).map(mapCategoryRow);
    const descendants = getDescendantCategoryIds(mapped, d.id);
    if (descendants.has(d.parentCategoryId)) {
      return {
        success: false,
        error: "Cannot move a category under one of its own subcategories.",
      };
    }

    const parent = mapped.find((c) => c.id === d.parentCategoryId);
    if (!parent || parent.domainId !== d.domainId) {
      return {
        success: false,
        error: "Parent category must belong to the same domain.",
      };
    }
  }

  const patch: Record<string, unknown> = {
    domain_id: d.domainId,
    parent_category_id: d.parentCategoryId || null,
    name: d.name,
    description: d.description || null,
  };

  let { data, error } = await supabase
    .from("categories")
    .update(patch)
    .eq("id", d.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackPatch = { ...patch };
    delete fallbackPatch.description;
    const retry = await supabase
      .from("categories")
      .update(fallbackPatch)
      .eq("id", d.id)
      .eq("user_id", user.id)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update category.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapCategoryRow(data) };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<LearningActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateLearningPaths();
  return { success: true };
}

// ============================================================================
// Learning Items
// ============================================================================

export async function createLearningItemAction(
  input: CreateLearningItemInput
): Promise<LearningActionResult<LearningItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createLearningItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid learning item.",
    };
  }

  const d = parsed.data;
  const profile = await resolveUserProfileContext(user);
  const todayDate = getLocalDateInTimezone(profile.timezone);
  const supabase = await createClient();

  const startDate =
    d.startDate || (d.status === "in_progress" ? todayDate : null);
  const completedAt =
    d.status === "completed" ? new Date().toISOString() : null;

  const payload: Record<string, unknown> = {
    user_id: user.id,
    title: d.title,
    description: d.description || null,
    personal_notes: d.personalNotes || null,
    domain_id: d.domainId || null,
    category_id: d.categoryId || null,
    priority: d.priority,
    status: d.status,
    is_recommended: d.isRecommended,
    start_date: startDate,
    target_date: d.targetDate || null,
    completed_at: completedAt,
  };

  let { data, error } = await supabase
    .from("learning_items")
    .insert(payload)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackPayload = { ...payload };
    delete fallbackPayload.personal_notes;
    delete fallbackPayload.start_date;
    const retry = await supabase
      .from("learning_items")
      .insert(fallbackPayload)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to create learning item.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapLearningItemRow(data) };
}

export async function updateLearningItemAction(
  input: UpdateLearningItemInput
): Promise<LearningActionResult<LearningItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateLearningItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid learning item update.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title;
  if (d.description !== undefined) patch.description = d.description || null;
  if (d.personalNotes !== undefined)
    patch.personal_notes = d.personalNotes || null;
  if (d.domainId !== undefined) patch.domain_id = d.domainId || null;
  if (d.categoryId !== undefined) patch.category_id = d.categoryId || null;
  if (d.priority !== undefined) patch.priority = d.priority;
  if (d.isRecommended !== undefined) patch.is_recommended = d.isRecommended;
  if (d.startDate !== undefined) patch.start_date = d.startDate || null;
  if (d.targetDate !== undefined) patch.target_date = d.targetDate || null;

  if (d.status !== undefined) {
    patch.status = d.status;
    if (d.status === "completed") {
      patch.completed_at = d.completedAt ?? new Date().toISOString();
    } else {
      patch.completed_at = d.completedAt ?? null;
    }

    if (d.status === "in_progress" && d.startDate === undefined) {
      const profile = await resolveUserProfileContext(user);
      const { data: existing } = await supabase
        .from("learning_items")
        .select("*")
        .eq("id", d.id)
        .eq("user_id", user.id)
        .single();
      if (existing && !("start_date" in existing && existing.start_date)) {
        patch.start_date = getLocalDateInTimezone(profile.timezone);
      }
    }
  } else if (d.completedAt !== undefined) {
    patch.completed_at = d.completedAt;
  }

  let { data, error } = await supabase
    .from("learning_items")
    .update(patch)
    .eq("id", d.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackPatch = { ...patch };
    delete fallbackPatch.personal_notes;
    delete fallbackPatch.start_date;
    const retry = await supabase
      .from("learning_items")
      .update(fallbackPatch)
      .eq("id", d.id)
      .eq("user_id", user.id)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update learning item.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapLearningItemRow(data) };
}

export async function deleteLearningItemAction(
  itemId: string
): Promise<LearningActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("learning_items")
    .delete()
    .eq("id", itemId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateLearningPaths();
  return { success: true };
}

// ============================================================================
// Learning Journal Entries
// ============================================================================

export async function saveJournalEntryAction(
  input: SaveJournalEntryInput
): Promise<LearningActionResult<LearningJournalEntryRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = saveJournalEntrySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid journal entry.",
    };
  }

  const d = parsed.data;
  const composedContent = composeJournalContent({
    content: d.content,
    whatLearned: d.whatLearned,
    whatUnderstood: d.whatUnderstood,
    difficulties: d.difficulties,
    keyConcepts: d.keyConcepts,
    practicalExperiments: d.practicalExperiments,
    questions: d.questions,
    nextSteps: d.nextSteps,
  });

  const payload: Record<string, unknown> = {
    entry_date: d.entryDate,
    title: d.title || null,
    content: composedContent,
    what_learned: d.whatLearned || null,
    what_understood: d.whatUnderstood || null,
    difficulties: d.difficulties || null,
    key_concepts: d.keyConcepts || null,
    practical_experiments: d.practicalExperiments || null,
    questions: d.questions || null,
    next_steps: d.nextSteps || null,
  };

  const supabase = await createClient();

  if (d.id) {
    let { data, error } = await supabase
      .from("learning_journal_entries")
      .update(payload)
      .eq("id", d.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error && isMissingColumnError(error.message)) {
      const fallback = {
        entry_date: d.entryDate,
        title: d.title || null,
        content: composedContent,
      };
      const retry = await supabase
        .from("learning_journal_entries")
        .update(fallback)
        .eq("id", d.id)
        .eq("user_id", user.id)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      return {
        success: false,
        error: error?.message ?? "Failed to update journal entry.",
      };
    }

    revalidateLearningPaths();
    return { success: true, data: mapJournalEntryRow(data) };
  }

  const insertPayload = {
    ...payload,
    user_id: user.id,
    learning_item_id: d.learningItemId,
  };

  let { data, error } = await supabase
    .from("learning_journal_entries")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallback = {
      user_id: user.id,
      learning_item_id: d.learningItemId,
      entry_date: d.entryDate,
      title: d.title || null,
      content: composedContent,
    };
    const retry = await supabase
      .from("learning_journal_entries")
      .insert(fallback)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to save journal entry.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapJournalEntryRow(data) };
}

export async function deleteJournalEntryAction(
  entryId: string
): Promise<LearningActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("learning_journal_entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateLearningPaths();
  return { success: true };
}

// ============================================================================
// Learning References
// ============================================================================

export async function saveReferenceAction(
  input: SaveReferenceInput
): Promise<LearningActionResult<LearningReferenceRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = saveReferenceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid learning resource.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  if (d.id) {
    const { data, error } = await supabase
      .from("learning_references")
      .update({
        title: d.title,
        url: d.url,
        reference_type: d.referenceType,
        notes: d.notes || null,
      })
      .eq("id", d.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return {
        success: false,
        error: error?.message ?? "Failed to update learning resource.",
      };
    }

    revalidateLearningPaths();
    return { success: true, data: mapReferenceRow(data) };
  }

  const { data, error } = await supabase
    .from("learning_references")
    .insert({
      user_id: user.id,
      learning_item_id: d.learningItemId,
      title: d.title,
      url: d.url,
      reference_type: d.referenceType,
      notes: d.notes || null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to save learning resource.",
    };
  }

  revalidateLearningPaths();
  return { success: true, data: mapReferenceRow(data) };
}

export async function deleteReferenceAction(
  referenceId: string
): Promise<LearningActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("learning_references")
    .delete()
    .eq("id", referenceId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateLearningPaths();
  return { success: true };
}
