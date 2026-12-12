"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createDashboardTaskAction,
  deleteDailyActivityAction,
  postponeActivityAction,
  updateDailyActivityAction,
} from "@/lib/actions/end-note";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { createClient } from "@/lib/supabase/server";
import {
  mapTaskStatusToLearningStatus,
  parseTaskStatusOverrides,
} from "@/lib/utils/tasks-hub";
import {
  activityPrioritySchema,
  activityStatusSchema,
} from "@/lib/validations/end-note";
import type { ActivityPriority, ActivityStatus } from "@/types/end-note";
import type { UnifiedTaskRecord } from "@/types/tasks";

export interface TasksActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

const updateUnifiedTaskSchema = z.object({
  activityId: z.string().uuid().nullable().optional(),
  taskId: z.string().uuid().nullable().optional(),
  learningItemId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().max(2000).optional(),
  priority: activityPrioritySchema.optional(),
  status: activityStatusSchema.optional(),
  isFocus: z.boolean().optional(),
});

function revalidateTaskViews() {
  revalidatePath("/tasks");
  revalidatePath("/home");
  revalidatePath("/end-note");
  revalidatePath("/tomorrows-focus");
  revalidatePath("/learning");
}

function isStatusCheckConstraintError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return error.code === "23514" || msg.includes("status_check");
}

export async function createUnifiedTaskAction(input: {
  scheduledDate: string;
  title: string;
  description?: string;
  priority: ActivityPriority;
  isFocus?: boolean;
}): Promise<TasksActionResult<UnifiedTaskRecord>> {
  const res = await createDashboardTaskAction(input);
  if (!res.success || !res.data) {
    return {
      success: false,
      error: res.error ?? "Unable to create task.",
    };
  }

  const d = res.data;
  revalidateTaskViews();

  return {
    success: true,
    data: {
      id: d.id,
      itemKind: "task",
      activityId: d.id,
      taskId: d.taskId,
      learningItemId: null,
      dailyNoteId: d.dailyNoteId,
      recurrenceRuleId: d.recurrenceRuleId,
      title: d.title,
      notes: d.notes,
      category: d.isFocus ? "Deep Work" : null,
      source: "end_note",
      activityKind: d.activityKind,
      priority: d.priority,
      status: d.status,
      isFocus: d.isFocus,
      scheduledDate: d.scheduledDate,
      originalScheduledDate: d.originalScheduledDate ?? d.scheduledDate,
      postponementCount: d.postponementCount,
      createdAt: d.createdAt,
      completedAt: d.completedAt,
      updatedAt: d.updatedAt,
    },
  };
}

export async function updateUnifiedTaskAction(input: {
  activityId?: string | null;
  taskId?: string | null;
  learningItemId?: string | null;
  title?: string;
  notes?: string;
  priority?: ActivityPriority;
  status?: ActivityStatus;
  isFocus?: boolean;
}): Promise<TasksActionResult<{ completedAt: string | null }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateUnifiedTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task update.",
    };
  }

  const d = parsed.data;

  // 1. Learning Topic item updated directly from Tasks Hub
  if (d.learningItemId) {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = {};
    if (d.title !== undefined) patch.title = d.title;
    if (d.notes !== undefined) patch.description = d.notes || null;
    if (d.priority !== undefined) patch.priority = d.priority;

    let nextCompletedAt: string | null = null;
    if (d.status !== undefined) {
      const learningStatus = mapTaskStatusToLearningStatus(d.status);
      patch.status = learningStatus;
      nextCompletedAt = learningStatus === "completed" ? nowIso : null;
      patch.completed_at = nextCompletedAt;
    }

    const { error } = await supabase
      .from("learning_items")
      .update(patch)
      .eq("id", d.learningItemId)
      .eq("user_id", user.id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidateTaskViews();
    return { success: true, data: { completedAt: nextCompletedAt } };
  }

  // 2. Linked daily_activity item
  if (d.activityId) {
    const res = await updateDailyActivityAction({
      activityId: d.activityId,
      title: d.title,
      notes: d.notes,
      priority: d.priority,
      status: d.status,
      isFocus: d.isFocus,
    });
    revalidateTaskViews();
    return res;
  }

  // 3. Standalone canonical task row
  if (!d.taskId) {
    return { success: false, error: "Task reference is missing." };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, status, completed_at")
    .eq("id", d.taskId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { success: false, error: "Task not found." };
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title;
  if (d.notes !== undefined) patch.description = d.notes || null;
  if (d.priority !== undefined) patch.priority = d.priority;

  let nextCompletedAt = (existing.completed_at as string | null) ?? null;
  if (d.status !== undefined) {
    patch.status = d.status;
    nextCompletedAt = d.status === "completed" ? nowIso : null;
    patch.completed_at = nextCompletedAt;
  }

  let { error: updateErr } = await supabase
    .from("tasks")
    .update(patch)
    .eq("id", d.taskId)
    .eq("user_id", user.id);

  let usedStatusOverride = false;
  if (
    updateErr &&
    isStatusCheckConstraintError(updateErr) &&
    (d.status === "not_started" || d.status === "on_hold")
  ) {
    const fallbackDbStatus = d.status === "on_hold" ? "postponed" : "pending";
    const retry = await supabase
      .from("tasks")
      .update({ ...patch, status: fallbackDbStatus })
      .eq("id", d.taskId)
      .eq("user_id", user.id);
    updateErr = retry.error;
    if (!updateErr) {
      usedStatusOverride = true;
      const overrides = parseTaskStatusOverrides(
        user.user_metadata?.task_status_overrides
      );
      overrides[d.taskId] = d.status;
      await supabase.auth.updateUser({
        data: { task_status_overrides: overrides },
      });
    }
  }

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  if (d.status !== undefined && !usedStatusOverride) {
    const overrides = parseTaskStatusOverrides(
      user.user_metadata?.task_status_overrides
    );
    if (overrides[d.taskId]) {
      delete overrides[d.taskId];
      await supabase.auth.updateUser({
        data: { task_status_overrides: overrides },
      });
    }
  }

  revalidateTaskViews();
  return { success: true, data: { completedAt: nextCompletedAt } };
}

export async function deleteUnifiedTaskAction(input: {
  activityId?: string | null;
  taskId?: string | null;
  learningItemId?: string | null;
}): Promise<TasksActionResult> {
  const user = await requireAuthenticatedUser("/login");

  if (input.learningItemId) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("learning_items")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", input.learningItemId)
      .eq("user_id", user.id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidateTaskViews();
    return { success: true };
  }

  if (input.activityId) {
    const res = await deleteDailyActivityAction(input.activityId);
    revalidateTaskViews();
    return res;
  }

  if (!input.taskId) {
    return { success: false, error: "Task reference is missing." };
  }

  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("tasks")
    .update({ archived_at: nowIso })
    .eq("id", input.taskId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateTaskViews();
  return { success: true };
}

export async function postponeUnifiedTaskAction(input: {
  activityId?: string | null;
  taskId?: string | null;
  targetDate: string;
  reason?: string;
}): Promise<TasksActionResult<{ targetDate: string }>> {
  const user = await requireAuthenticatedUser("/login");

  if (input.activityId) {
    const res = await postponeActivityAction({
      activityId: input.activityId,
      targetDate: input.targetDate,
      reason: input.reason,
    });
    revalidateTaskViews();
    return res;
  }

  if (!input.taskId) {
    return { success: false, error: "Task reference is missing." };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, current_scheduled_date, postponement_count, status")
    .eq("id", input.taskId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { success: false, error: "Task not found." };
  }

  const fromDate = existing.current_scheduled_date as string;
  if (input.targetDate <= fromDate) {
    return {
      success: false,
      error: "Target date must be after the current scheduled date.",
    };
  }

  const nextCount = Number(existing.postponement_count ?? 0) + 1;
  const { error: updateErr } = await supabase
    .from("tasks")
    .update({
      current_scheduled_date: input.targetDate,
      postponement_count: nextCount,
      status: "pending",
      completed_at: null,
    })
    .eq("id", input.taskId)
    .eq("user_id", user.id);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  await supabase.from("task_history").insert({
    user_id: user.id,
    task_id: input.taskId,
    event_type: "postponed",
    from_date: fromDate,
    to_date: input.targetDate,
    previous_status: existing.status as string,
    new_status: "pending",
    reason: input.reason || null,
  });

  revalidateTaskViews();
  return { success: true, data: { targetDate: input.targetDate } };
}
