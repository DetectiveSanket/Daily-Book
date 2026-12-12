"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  mapMilestoneRow,
  mapTaskRowToOption,
  type MilestoneRow,
} from "@/lib/services/milestones.service";
import { createClient } from "@/lib/supabase/server";
import {
  createMilestoneObjectiveTaskSchema,
  createMilestoneSchema,
  linkLearningItemToMilestoneSchema,
  linkTaskToMilestoneSchema,
  milestoneStatusSchema,
  updateMilestoneLearningStatusSchema,
  updateMilestoneSchema,
  updateMilestoneTaskStatusSchema,
  type CreateMilestoneInput,
  type CreateMilestoneObjectiveTaskInput,
  type LinkLearningItemToMilestoneInput,
  type LinkTaskToMilestoneInput,
  type UpdateMilestoneInput,
  type UpdateMilestoneLearningStatusInput,
  type UpdateMilestoneTaskStatusInput,
} from "@/lib/validations/milestones";
import type {
  MilestoneLinkedLearningItem,
  MilestoneLinkedTask,
  MilestoneRecord,
  MilestoneStatus,
  MilestoneTaskOption,
} from "@/types/milestones";

export interface MilestoneActionResult<T = void> {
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

function revalidateMilestonePaths() {
  revalidatePath("/milestones");
  revalidatePath("/home");
  revalidatePath("/tasks");
  revalidatePath("/learning");
  revalidatePath("/end-note");
}

// ============================================================================
// Milestone CRUD & Archive
// ============================================================================

export async function createMilestoneAction(
  input: CreateMilestoneInput
): Promise<MilestoneActionResult<MilestoneRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid milestone details.",
    };
  }

  const supabase = await createClient();
  const completedAt =
    parsed.data.status === "completed" ? new Date().toISOString() : null;

  const basePayload = {
    user_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description || null,
    priority: parsed.data.priority,
    status: parsed.data.status,
    start_date: parsed.data.startDate || null,
    target_date: parsed.data.targetDate || null,
    completed_at: completedAt,
    progress_note: parsed.data.progressNote || null,
  };

  let { data, error } = await supabase
    .from("milestones")
    .insert({
      ...basePayload,
      domain_id: parsed.data.domainId || null,
      category_id: parsed.data.categoryId || null,
    })
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallback = await supabase
      .from("milestones")
      .insert(basePayload)
      .select("*")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to create milestone.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapMilestoneRow(data as MilestoneRow),
  };
}

export async function updateMilestoneAction(
  input: UpdateMilestoneInput
): Promise<MilestoneActionResult<MilestoneRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid milestone update.",
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("milestones")
    .select("id, status, completed_at")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "Milestone not found." };
  }

  const completedAt =
    parsed.data.status === "completed"
      ? (existing.completed_at as string | null) ?? new Date().toISOString()
      : null;

  const basePatch = {
    title: parsed.data.title,
    description: parsed.data.description || null,
    priority: parsed.data.priority,
    status: parsed.data.status,
    start_date: parsed.data.startDate || null,
    target_date: parsed.data.targetDate || null,
    completed_at: completedAt,
    progress_note: parsed.data.progressNote || null,
  };

  let { data, error } = await supabase
    .from("milestones")
    .update({
      ...basePatch,
      domain_id: parsed.data.domainId || null,
      category_id: parsed.data.categoryId || null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallback = await supabase
      .from("milestones")
      .update(basePatch)
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .select("*")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update milestone.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapMilestoneRow(data as MilestoneRow),
  };
}

export async function updateMilestoneStatusAction(
  milestoneId: string,
  status: MilestoneStatus
): Promise<MilestoneActionResult<MilestoneRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsedStatus = milestoneStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return { success: false, error: "Invalid milestone status." };
  }

  const supabase = await createClient();
  const completedAt =
    parsedStatus.data === "completed" ? new Date().toISOString() : null;

  const { data, error } = await supabase
    .from("milestones")
    .update({
      status: parsedStatus.data,
      completed_at: completedAt,
    })
    .eq("id", milestoneId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update milestone status.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapMilestoneRow(data as MilestoneRow),
  };
}

export async function archiveMilestoneAction(
  milestoneId: string
): Promise<MilestoneActionResult<MilestoneRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("milestones")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", milestoneId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to archive milestone.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapMilestoneRow(data as MilestoneRow),
  };
}

export async function restoreMilestoneAction(
  milestoneId: string
): Promise<MilestoneActionResult<MilestoneRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("milestones")
    .update({ archived_at: null })
    .eq("id", milestoneId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to restore milestone.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapMilestoneRow(data as MilestoneRow),
  };
}

export async function deleteMilestoneAction(
  milestoneId: string
): Promise<MilestoneActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Failed to delete milestone.",
    };
  }

  revalidateMilestonePaths();
  return { success: true };
}

// ============================================================================
// Milestone <-> Task Links & Objectives
// ============================================================================

export async function linkTaskToMilestoneAction(
  input: LinkTaskToMilestoneInput
): Promise<MilestoneActionResult<MilestoneLinkedTask>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = linkTaskToMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid link request.",
    };
  }

  const supabase = await createClient();

  const [milestoneRes, taskRes] = await Promise.all([
    supabase
      .from("milestones")
      .select("id")
      .eq("id", parsed.data.milestoneId)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("tasks")
      .select(
        "id, title, description, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, archived_at, created_at, updated_at"
      )
      .eq("id", parsed.data.taskId)
      .eq("user_id", user.id)
      .single(),
  ]);

  if (milestoneRes.error || !milestoneRes.data) {
    return { success: false, error: "Milestone not found." };
  }
  if (taskRes.error || !taskRes.data) {
    return { success: false, error: "Task not found." };
  }

  const { data: linkRow, error: linkError } = await supabase
    .from("milestone_tasks")
    .insert({
      user_id: user.id,
      milestone_id: parsed.data.milestoneId,
      task_id: parsed.data.taskId,
    })
    .select("id, milestone_id, task_id, created_at")
    .single();

  if (linkError || !linkRow) {
    return {
      success: false,
      error:
        linkError?.code === "23505"
          ? "This task is already linked to the milestone."
          : linkError?.message ?? "Failed to link task to milestone.",
    };
  }

  const mappedTask = mapTaskRowToOption(
    taskRes.data as Parameters<typeof mapTaskRowToOption>[0]
  );

  revalidateMilestonePaths();
  return {
    success: true,
    data: {
      ...mappedTask,
      linkId: linkRow.id as string,
      milestoneId: linkRow.milestone_id as string,
      linkedAt: linkRow.created_at as string,
    },
  };
}

export async function unlinkTaskFromMilestoneAction(
  input: LinkTaskToMilestoneInput
): Promise<MilestoneActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = linkTaskToMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid unlink request." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("milestone_tasks")
    .delete()
    .eq("milestone_id", parsed.data.milestoneId)
    .eq("task_id", parsed.data.taskId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Failed to unlink task.",
    };
  }

  revalidateMilestonePaths();
  return { success: true };
}

export async function createMilestoneObjectiveTaskAction(
  input: CreateMilestoneObjectiveTaskInput
): Promise<
  MilestoneActionResult<{
    linkedTask: MilestoneLinkedTask;
    taskOption: MilestoneTaskOption;
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createMilestoneObjectiveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid objective details.",
    };
  }

  const supabase = await createClient();
  const { data: milestone, error: milestoneError } = await supabase
    .from("milestones")
    .select("id, title")
    .eq("id", parsed.data.milestoneId)
    .eq("user_id", user.id)
    .single();

  if (milestoneError || !milestone) {
    return { success: false, error: "Milestone not found." };
  }

  const { data: taskRow, error: taskError } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      category: milestone.title as string,
      priority: parsed.data.priority,
      status: "pending",
      source: "milestone",
      original_scheduled_date: parsed.data.scheduledDate,
      current_scheduled_date: parsed.data.scheduledDate,
    })
    .select(
      "id, title, description, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, archived_at, created_at, updated_at"
    )
    .single();

  if (taskError || !taskRow) {
    return {
      success: false,
      error: taskError?.message ?? "Failed to create objective task.",
    };
  }

  const { data: linkRow, error: linkError } = await supabase
    .from("milestone_tasks")
    .insert({
      user_id: user.id,
      milestone_id: parsed.data.milestoneId,
      task_id: taskRow.id as string,
    })
    .select("id, milestone_id, task_id, created_at")
    .single();

  if (linkError || !linkRow) {
    return {
      success: false,
      error:
        linkError?.message ?? "Objective created, but failed to link to milestone.",
    };
  }

  const taskOption = mapTaskRowToOption(
    taskRow as Parameters<typeof mapTaskRowToOption>[0]
  );

  revalidateMilestonePaths();
  return {
    success: true,
    data: {
      taskOption,
      linkedTask: {
        ...taskOption,
        linkId: linkRow.id as string,
        milestoneId: linkRow.milestone_id as string,
        linkedAt: linkRow.created_at as string,
      },
    },
  };
}

export async function updateMilestoneTaskStatusAction(
  input: UpdateMilestoneTaskStatusInput
): Promise<MilestoneActionResult<MilestoneTaskOption>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateMilestoneTaskStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid task status update." };
  }

  const supabase = await createClient();
  const completedAt =
    parsed.data.status === "completed" ? new Date().toISOString() : null;

  const { data, error } = await supabase
    .from("tasks")
    .update({
      status: parsed.data.status,
      completed_at: completedAt,
    })
    .eq("id", parsed.data.taskId)
    .eq("user_id", user.id)
    .select(
      "id, title, description, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, archived_at, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update task status.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: mapTaskRowToOption(data as Parameters<typeof mapTaskRowToOption>[0]),
  };
}

// ============================================================================
// Milestone <-> Learning Item Links
// ============================================================================

export async function linkLearningItemToMilestoneAction(
  input: LinkLearningItemToMilestoneInput
): Promise<MilestoneActionResult<MilestoneLinkedLearningItem>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = linkLearningItemToMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid link request.",
    };
  }

  const supabase = await createClient();

  const [milestoneRes, itemRes] = await Promise.all([
    supabase
      .from("milestones")
      .select("id")
      .eq("id", parsed.data.milestoneId)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("learning_items")
      .select("*")
      .eq("id", parsed.data.learningItemId)
      .eq("user_id", user.id)
      .single(),
  ]);

  if (milestoneRes.error || !milestoneRes.data) {
    return { success: false, error: "Milestone not found." };
  }
  if (itemRes.error || !itemRes.data) {
    return { success: false, error: "Learning topic not found." };
  }

  const { data: linkRow, error: linkError } = await supabase
    .from("milestone_learning_items")
    .insert({
      user_id: user.id,
      milestone_id: parsed.data.milestoneId,
      learning_item_id: parsed.data.learningItemId,
    })
    .select("id, milestone_id, learning_item_id, created_at")
    .single();

  if (linkError || !linkRow) {
    return {
      success: false,
      error:
        linkError?.code === "23505"
          ? "This learning topic is already linked to the milestone."
          : linkError?.message ?? "Failed to link learning topic.",
    };
  }

  const item = itemRes.data;

  revalidateMilestonePaths();
  return {
    success: true,
    data: {
      linkId: linkRow.id as string,
      milestoneId: linkRow.milestone_id as string,
      learningItemId: item.id as string,
      linkedAt: linkRow.created_at as string,
      id: item.id as string,
      title: item.title as string,
      description: (item.description as string | null) ?? "",
      domainId: (item.domain_id as string | null) ?? null,
      categoryId: (item.category_id as string | null) ?? null,
      priority: item.priority,
      status: item.status,
      startDate: (item.start_date as string | null) ?? null,
      targetDate: (item.target_date as string | null) ?? null,
      completedAt: (item.completed_at as string | null) ?? null,
      createdAt: item.created_at as string,
      updatedAt: item.updated_at as string,
    },
  };
}

export async function unlinkLearningItemFromMilestoneAction(
  input: LinkLearningItemToMilestoneInput
): Promise<MilestoneActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = linkLearningItemToMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid unlink request." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("milestone_learning_items")
    .delete()
    .eq("milestone_id", parsed.data.milestoneId)
    .eq("learning_item_id", parsed.data.learningItemId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Failed to unlink learning topic.",
    };
  }

  revalidateMilestonePaths();
  return { success: true };
}

export async function updateMilestoneLearningStatusAction(
  input: UpdateMilestoneLearningStatusInput
): Promise<
  MilestoneActionResult<{
    id: string;
    status: MilestoneLinkedLearningItem["status"];
    completedAt: string | null;
    updatedAt: string;
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateMilestoneLearningStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid learning status update." };
  }

  const supabase = await createClient();
  const completedAt =
    parsed.data.status === "completed" ? new Date().toISOString() : null;

  const { data, error } = await supabase
    .from("learning_items")
    .update({
      status: parsed.data.status,
      completed_at: completedAt,
    })
    .eq("id", parsed.data.learningItemId)
    .eq("user_id", user.id)
    .select("id, status, completed_at, updated_at")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update learning status.",
    };
  }

  revalidateMilestonePaths();
  return {
    success: true,
    data: {
      id: data.id as string,
      status: data.status as MilestoneLinkedLearningItem["status"],
      completedAt: (data.completed_at as string | null) ?? null,
      updatedAt: data.updated_at as string,
    },
  };
}
