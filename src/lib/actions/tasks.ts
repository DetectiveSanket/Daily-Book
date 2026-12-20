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
  revalidatePath("/milestones");
  revalidatePath("/inbox");
}

function isMissingColumnError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("schema cache") ||
    (lower.includes("column") && lower.includes("does not exist"))
  );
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
  pinAsFocus?: boolean;
}): Promise<TasksActionResult<{ targetDate: string }>> {
  const user = await requireAuthenticatedUser("/login");

  if (input.activityId) {
    const res = await postponeActivityAction({
      activityId: input.activityId,
      targetDate: input.targetDate,
      reason: input.reason,
      pinAsFocus: input.pinAsFocus,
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
  if (input.targetDate === fromDate) {
    return {
      success: false,
      error: "Please pick a different date than the current scheduled date.",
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

export type TaskRouteDestination =
  | "tomorrows_focus"
  | "reschedule"
  | "learning"
  | "milestone"
  | "inbox"
  | "park_status";

export interface RouteTaskInput {
  destination: TaskRouteDestination;
  activityId?: string | null;
  taskId?: string | null;
  title: string;
  notes?: string;
  priority: ActivityPriority;
  targetDate?: string;
  reason?: string;
  pinAsFocus?: boolean;
  domainId?: string | null;
  learningStatus?: "pending" | "in_progress" | "on_hold";
  parkStatus?: "on_hold" | "not_started" | "blocked" | "cancelled";
}

export interface RouteTaskOutcome {
  destination: TaskRouteDestination;
  removedFromTasks: boolean;
  targetDate?: string;
  newStatus?: ActivityStatus;
  createdRecordId?: string;
  href?: string;
}

async function archiveSourceTaskRecords(params: {
  userId: string;
  activityId?: string | null;
  taskId?: string | null;
  reason: string;
}) {
  const { userId, activityId, taskId, reason } = params;
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  let resolvedTaskId = taskId ?? null;

  if (activityId) {
    const { data: actRow } = await supabase
      .from("daily_activities")
      .select("id, task_id, status")
      .eq("id", activityId)
      .eq("user_id", userId)
      .maybeSingle();

    if (!resolvedTaskId && actRow?.task_id) {
      resolvedTaskId = actRow.task_id as string;
    }

    await supabase
      .from("daily_activities")
      .update({ archived_at: nowIso })
      .eq("id", activityId)
      .eq("user_id", userId);
  }

  if (resolvedTaskId) {
    await supabase
      .from("daily_activities")
      .update({ archived_at: nowIso })
      .eq("task_id", resolvedTaskId)
      .eq("user_id", userId)
      .is("archived_at", null);

    await supabase
      .from("tasks")
      .update({ archived_at: nowIso })
      .eq("id", resolvedTaskId)
      .eq("user_id", userId);

    await supabase.from("task_history").insert({
      user_id: userId,
      task_id: resolvedTaskId,
      daily_activity_id: activityId ?? null,
      event_type: "archived",
      reason,
    });
  }
}

export async function routeTaskToDestinationAction(
  input: RouteTaskInput
): Promise<TasksActionResult<RouteTaskOutcome>> {
  const user = await requireAuthenticatedUser("/login");
  const title = input.title.trim();
  if (!title) {
    return { success: false, error: "Task title is required." };
  }

  if (input.destination === "tomorrows_focus") {
    if (!input.targetDate) {
      return { success: false, error: "Tomorrow date is required." };
    }
    const res = await postponeUnifiedTaskAction({
      activityId: input.activityId,
      taskId: input.taskId,
      targetDate: input.targetDate,
      reason: input.reason || "Moved to Tomorrow's Focus",
      pinAsFocus: true,
    });
    if (!res.success) {
      return { success: false, error: res.error };
    }
    return {
      success: true,
      data: {
        destination: "tomorrows_focus",
        removedFromTasks: false,
        targetDate: input.targetDate,
        href: `/tomorrows-focus?date=${input.targetDate}`,
      },
    };
  }

  if (input.destination === "reschedule") {
    if (!input.targetDate) {
      return { success: false, error: "Please select a target date." };
    }
    const res = await postponeUnifiedTaskAction({
      activityId: input.activityId,
      taskId: input.taskId,
      targetDate: input.targetDate,
      reason: input.reason,
      pinAsFocus: Boolean(input.pinAsFocus),
    });
    if (!res.success) {
      return { success: false, error: res.error };
    }
    return {
      success: true,
      data: {
        destination: "reschedule",
        removedFromTasks: false,
        targetDate: input.targetDate,
      },
    };
  }

  if (input.destination === "park_status") {
    const nextStatus: ActivityStatus = input.parkStatus ?? "on_hold";
    const res = await updateUnifiedTaskAction({
      activityId: input.activityId,
      taskId: input.taskId,
      status: nextStatus,
    });
    if (!res.success) {
      return { success: false, error: res.error };
    }
    return {
      success: true,
      data: {
        destination: "park_status",
        removedFromTasks: false,
        newStatus: nextStatus,
      },
    };
  }

  const supabase = await createClient();

  if (input.destination === "learning") {
    const payload: Record<string, unknown> = {
      user_id: user.id,
      domain_id: input.domainId || null,
      title,
      description: input.notes?.trim() || null,
      priority: input.priority,
      status: input.learningStatus ?? "in_progress",
      target_date: input.targetDate || null,
    };

    const { data, error } = await supabase
      .from("learning_items")
      .insert(payload)
      .select("id")
      .single();

    if (error || !data) {
      return {
        success: false,
        error: error?.message ?? "Unable to move task to Learning.",
      };
    }

    await archiveSourceTaskRecords({
      userId: user.id,
      activityId: input.activityId,
      taskId: input.taskId,
      reason: "Converted into Learning Topic",
    });

    revalidateTaskViews();
    return {
      success: true,
      data: {
        destination: "learning",
        removedFromTasks: true,
        createdRecordId: data.id as string,
        href: `/learning?item=${data.id as string}`,
      },
    };
  }

  if (input.destination === "milestone") {
    const todayStr = new Date().toISOString().slice(0, 10);
    const targetDate =
      input.targetDate && input.targetDate >= todayStr
        ? input.targetDate
        : null;

    const payload: Record<string, unknown> = {
      user_id: user.id,
      domain_id: input.domainId || null,
      title,
      description: input.notes?.trim() || null,
      priority: input.priority,
      status: "in_progress",
      start_date: todayStr,
      target_date: targetDate,
    };

    let { data, error } = await supabase
      .from("milestones")
      .insert(payload)
      .select("id")
      .single();

    if (error && isMissingColumnError(error.message)) {
      const fallbackPayload = { ...payload };
      delete fallbackPayload.domain_id;
      const retry = await supabase
        .from("milestones")
        .insert(fallbackPayload)
        .select("id")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      return {
        success: false,
        error: error?.message ?? "Unable to move task to Milestones.",
      };
    }

    await archiveSourceTaskRecords({
      userId: user.id,
      activityId: input.activityId,
      taskId: input.taskId,
      reason: "Converted into Personal Milestone",
    });

    revalidateTaskViews();
    return {
      success: true,
      data: {
        destination: "milestone",
        removedFromTasks: true,
        createdRecordId: data.id as string,
        href: "/milestones",
      },
    };
  }

  // destination === "inbox"
  const inboxPayload: Record<string, unknown> = {
    user_id: user.id,
    title,
    content: input.notes?.trim() || null,
    suggested_type: "task",
    status: "new",
    priority: input.priority,
  };

  let { data: inboxData, error: inboxErr } = await supabase
    .from("inbox_items")
    .insert(inboxPayload)
    .select("id")
    .single();

  if (inboxErr && isMissingColumnError(inboxErr.message)) {
    const fallbackInbox = { ...inboxPayload };
    delete fallbackInbox.priority;
    const retry = await supabase
      .from("inbox_items")
      .insert(fallbackInbox)
      .select("id")
      .single();
    inboxData = retry.data;
    inboxErr = retry.error;
  }

  if (inboxErr || !inboxData) {
    return {
      success: false,
      error: inboxErr?.message ?? "Unable to move task to Inbox.",
    };
  }

  await archiveSourceTaskRecords({
    userId: user.id,
    activityId: input.activityId,
    taskId: input.taskId,
    reason: "Moved back to Inbox backlog",
  });

  revalidateTaskViews();
  return {
    success: true,
    data: {
      destination: "inbox",
      removedFromTasks: true,
      createdRecordId: inboxData.id as string,
      href: "/inbox",
    },
  };
}
