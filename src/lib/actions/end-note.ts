"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  carryForwardActivityToDate,
  carryForwardPendingForNote,
  ensureDailyNoteForDate,
  getEndNoteDetailByDate,
  getTaskHistoryForActivity,
  PRIVATE_END_NOTE_BUCKET,
} from "@/lib/services/end-note.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { createClient } from "@/lib/supabase/server";
import { invalidateCachedStorageUrl } from "@/lib/supabase/storage-urls";
import { parseTaskStatusOverrides } from "@/lib/utils/tasks-hub";
import {
  createDailyActivitySchema,
  getTaskHistorySchema,
  postponeActivitySchema,
  saveDailyNoteSchema,
  updateDailyActivitySchema,
  type CreateDailyActivityInput,
  type GetTaskHistoryInput,
  type PostponeActivityInput,
  type SaveDailyNoteInput,
  type UpdateDailyActivityInput,
} from "@/lib/validations/end-note";
import type {
  DailyActivityRecord,
  DailyNoteLifecycleStatus,
  DailyNoteRecord,
  EndNoteAttachment,
  TaskHistoryRecord,
} from "@/types/end-note";

export interface EndNoteActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const MAX_ATTACHMENT_BYTES = 26214400; // 25 MB (matches storage bucket limit)

export async function saveDailyNoteAction(
  input: SaveDailyNoteInput
): Promise<
  EndNoteActionResult<{
    updatedAt: string;
    lifecycleStatus: DailyNoteLifecycleStatus;
    carriedForwardCount: number;
    carriedTargetDate?: string;
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = saveDailyNoteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid note payload.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title.trim() || null;
  if (d.slogan !== undefined) patch.slogan = d.slogan.trim() || null;
  if (d.overallSummary !== undefined)
    patch.overall_summary = d.overallSummary || null;
  if (d.accomplishmentsNote !== undefined)
    patch.accomplishments_note = d.accomplishmentsNote || null;
  if (d.pendingNote !== undefined) patch.pending_note = d.pendingNote || null;
  if (d.wentWellNote !== undefined)
    patch.went_well_note = d.wentWellNote || null;
  if (d.challengesNote !== undefined)
    patch.challenges_note = d.challengesNote || null;
  if (d.learningNote !== undefined)
    patch.learning_note = d.learningNote || null;
  if (d.unplannedNote !== undefined)
    patch.unplanned_note = d.unplannedNote || null;
  if (d.tomorrowNote !== undefined)
    patch.tomorrow_note = d.tomorrowNote || null;
  if (d.mood !== undefined) patch.mood = d.mood;
  if (d.dayRating !== undefined) patch.day_rating = d.dayRating;
  if (d.lifecycleStatus !== undefined) {
    patch.lifecycle_status = d.lifecycleStatus;
    if (d.lifecycleStatus === "reviewed") {
      patch.reviewed_at = new Date().toISOString();
    }
  }
  if (d.customSections !== undefined) {
    patch.custom_sections = d.customSections;
  }

  let { data, error } = await supabase
    .from("daily_notes")
    .update(patch)
    .eq("id", d.noteId)
    .eq("user_id", user.id)
    .select("updated_at, lifecycle_status, local_date, timezone")
    .single();

  // Graceful fallback if custom_sections column hasn't been migrated yet
  if (
    error &&
    error.message.toLowerCase().includes("custom_sections") &&
    "custom_sections" in patch
  ) {
    const patchWithoutCustom = { ...patch };
    delete patchWithoutCustom.custom_sections;
    const retry = await supabase
      .from("daily_notes")
      .update(patchWithoutCustom)
      .eq("id", d.noteId)
      .eq("user_id", user.id)
      .select("updated_at, lifecycle_status, local_date, timezone")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Unable to save END Note.",
    };
  }

  let carriedForwardCount = 0;
  let carriedTargetDate: string | undefined;

  if (d.lifecycleStatus === "reviewed") {
    const rollover = await carryForwardPendingForNote(
      user.id,
      d.noteId,
      data.local_date as string,
      (data.timezone as string) || "Asia/Kolkata"
    );
    carriedForwardCount = rollover.carriedCount;
    if (carriedForwardCount > 0) {
      carriedTargetDate = rollover.targetDate;
    }
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return {
    success: true,
    data: {
      updatedAt: data.updated_at as string,
      lifecycleStatus: data.lifecycle_status as DailyNoteLifecycleStatus,
      carriedForwardCount,
      carriedTargetDate,
    },
  };
}

export async function createDailyActivityAction(
  input: CreateDailyActivityInput
): Promise<EndNoteActionResult<DailyActivityRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createDailyActivitySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid activity details.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  // Verify note ownership
  const { data: noteRow, error: noteErr } = await supabase
    .from("daily_notes")
    .select("id")
    .eq("id", d.dailyNoteId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (noteErr || !noteRow) {
    return { success: false, error: "Daily note not found." };
  }

  let taskId: string | null = null;
  let originalScheduledDate: string | null = null;
  const nowIso = new Date().toISOString();

  // Keep planned tasks linked to canonical `tasks` table; unplanned activities remain standalone.
  if (d.activityKind === "planned") {
    const { data: taskRow, error: taskErr } = await supabase
      .from("tasks")
      .insert({
        user_id: user.id,
        title: d.title,
        description: d.notes || null,
        priority: d.priority,
        status: d.status,
        source: "end_note",
        original_scheduled_date: d.scheduledDate,
        current_scheduled_date: d.scheduledDate,
        completed_at: d.status === "completed" ? nowIso : null,
      })
      .select("id, original_scheduled_date")
      .single();

    if (taskErr || !taskRow) {
      return {
        success: false,
        error: taskErr?.message ?? "Unable to create planned task.",
      };
    }

    taskId = taskRow.id as string;
    originalScheduledDate = taskRow.original_scheduled_date as string;
  }

  const { data: actRow, error: actErr } = await supabase
    .from("daily_activities")
    .insert({
      user_id: user.id,
      daily_note_id: d.dailyNoteId,
      task_id: taskId,
      title: d.title,
      notes: d.notes || null,
      activity_kind: d.activityKind,
      section_key: d.activityKind === "planned" ? "todays_plan" : "unplanned",
      scheduled_date: d.scheduledDate,
      priority: d.priority,
      status: d.status,
      is_focus: d.isFocus,
      completed_at: d.status === "completed" ? nowIso : null,
    })
    .select(
      "id, daily_note_id, task_id, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at"
    )
    .single();

  if (actErr || !actRow) {
    return {
      success: false,
      error: actErr?.message ?? "Unable to create activity.",
    };
  }

  if (taskId) {
    await supabase.from("task_history").insert({
      user_id: user.id,
      task_id: taskId,
      daily_activity_id: actRow.id as string,
      event_type: "created",
      to_date: d.scheduledDate,
      new_status: d.status,
      new_priority: d.priority,
    });
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return {
    success: true,
    data: {
      id: actRow.id as string,
      dailyNoteId: actRow.daily_note_id as string,
      taskId: (actRow.task_id as string | null) ?? null,
      recurrenceRuleId: null,
      occurrenceKey: null,
      carriedFromActivityId:
        (actRow.carried_from_activity_id as string | null) ?? null,
      title: actRow.title as string,
      notes: (actRow.notes as string | null) ?? "",
      activityKind: actRow.activity_kind as DailyActivityRecord["activityKind"],
      sectionKey: actRow.section_key as string,
      scheduledDate: actRow.scheduled_date as string,
      priority: actRow.priority as DailyActivityRecord["priority"],
      status: actRow.status as DailyActivityRecord["status"],
      isFocus: Boolean(actRow.is_focus),
      sortOrder: Number(actRow.sort_order ?? 0),
      completedAt: (actRow.completed_at as string | null) ?? null,
      createdAt: actRow.created_at as string,
      updatedAt: actRow.updated_at as string,
      originalScheduledDate,
      postponementCount: 0,
    },
  };
}

export async function updateDailyActivityAction(
  input: UpdateDailyActivityInput
): Promise<EndNoteActionResult<{ completedAt: string | null }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateDailyActivitySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid activity update.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("daily_activities")
    .select("id, task_id, status, priority, completed_at")
    .eq("id", d.activityId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { success: false, error: "Activity not found." };
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title;
  if (d.notes !== undefined) patch.notes = d.notes || null;
  if (d.priority !== undefined) patch.priority = d.priority;
  if (d.isFocus !== undefined) patch.is_focus = d.isFocus;

  let nextCompletedAt: string | null =
    (existing.completed_at as string | null) ?? null;

  if (d.status !== undefined) {
    patch.status = d.status;
    nextCompletedAt = d.status === "completed" ? nowIso : null;
    patch.completed_at = nextCompletedAt;
  }

  let { error: updateErr } = await supabase
    .from("daily_activities")
    .update(patch)
    .eq("id", d.activityId)
    .eq("user_id", user.id);

  const taskId = existing.task_id as string | null;
  let usedStatusOverride = false;

  if (
    updateErr &&
    (updateErr.code === "23514" ||
      updateErr.message.toLowerCase().includes("status_check")) &&
    (d.status === "not_started" || d.status === "on_hold")
  ) {
    const fallbackDbStatus = d.status === "on_hold" ? "postponed" : "pending";
    const retry = await supabase
      .from("daily_activities")
      .update({ ...patch, status: fallbackDbStatus })
      .eq("id", d.activityId)
      .eq("user_id", user.id);
    updateErr = retry.error;
    if (!updateErr) {
      usedStatusOverride = true;
      const overrides = parseTaskStatusOverrides(
        user.user_metadata?.task_status_overrides
      );
      overrides[d.activityId] = d.status;
      if (taskId) {
        overrides[taskId] = d.status;
      }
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
    let dirty = false;
    if (overrides[d.activityId]) {
      delete overrides[d.activityId];
      dirty = true;
    }
    if (taskId && overrides[taskId]) {
      delete overrides[taskId];
      dirty = true;
    }
    if (dirty) {
      await supabase.auth.updateUser({
        data: { task_status_overrides: overrides },
      });
    }
  }

  if (taskId) {
    const taskPatch: Record<string, unknown> = {};
    if (d.title !== undefined) taskPatch.title = d.title;
    if (d.notes !== undefined) taskPatch.description = d.notes || null;
    if (d.priority !== undefined) taskPatch.priority = d.priority;
    if (d.status !== undefined) {
      taskPatch.status = usedStatusOverride
        ? d.status === "on_hold"
          ? "postponed"
          : "pending"
        : d.status;
      taskPatch.completed_at = nextCompletedAt;
    }

    if (Object.keys(taskPatch).length > 0) {
      await supabase
        .from("tasks")
        .update(taskPatch)
        .eq("id", taskId)
        .eq("user_id", user.id);
    }

    if (d.status !== undefined && d.status !== existing.status) {
      const eventType =
        d.status === "completed"
          ? "completed"
          : existing.status === "completed"
            ? "reopened"
            : "status_changed";

      await supabase.from("task_history").insert({
        user_id: user.id,
        task_id: taskId,
        daily_activity_id: d.activityId,
        event_type: eventType,
        previous_status: existing.status as string,
        new_status: d.status,
      });
    }
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return { success: true, data: { completedAt: nextCompletedAt } };
}

export async function deleteDailyActivityAction(
  activityId: string
): Promise<EndNoteActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("daily_activities")
    .select("id, task_id")
    .eq("id", activityId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { success: false, error: "Activity not found." };
  }

  const nowIso = new Date().toISOString();
  const { error: delErr } = await supabase
    .from("daily_activities")
    .update({ archived_at: nowIso })
    .eq("id", activityId)
    .eq("user_id", user.id);

  if (delErr) {
    return { success: false, error: delErr.message };
  }

  const linkedTaskId = existing.task_id as string | null;
  if (linkedTaskId) {
    const { count } = await supabase
      .from("daily_activities")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("task_id", linkedTaskId)
      .is("archived_at", null);

    if ((count ?? 0) === 0) {
      await supabase
        .from("tasks")
        .update({ archived_at: nowIso })
        .eq("id", linkedTaskId)
        .eq("user_id", user.id);
    }
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");
  return { success: true };
}

export async function postponeActivityAction(
  input: PostponeActivityInput
): Promise<EndNoteActionResult<{ targetDate: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = postponeActivitySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid postpone request.",
    };
  }

  const profile = await resolveUserProfileContext(user);
  const res = await carryForwardActivityToDate({
    userId: user.id,
    activityId: parsed.data.activityId,
    targetDate: parsed.data.targetDate,
    timezone: profile.timezone,
    reason: parsed.data.reason,
    pinAsFocus: parsed.data.pinAsFocus,
  });

  if (!res.success || !res.targetDate) {
    return {
      success: false,
      error: res.error ?? "Unable to postpone activity.",
    };
  }

  revalidatePath("/end-note");
  revalidatePath("/home");
  revalidatePath("/tasks");

  return { success: true, data: { targetDate: res.targetDate } };
}

export async function uploadDailyNoteAttachmentAction(
  formData: FormData
): Promise<EndNoteActionResult<EndNoteAttachment>> {
  const user = await requireAuthenticatedUser("/login");
  const noteId = formData.get("noteId");
  const file = formData.get("file");

  if (typeof noteId !== "string" || !noteId) {
    return { success: false, error: "Missing daily note reference." };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Please select a file to upload." };
  }

  if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
    return {
      success: false,
      error: "Only JPEG, PNG, WebP, GIF images or PDF documents are allowed.",
    };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      success: false,
      error: "Attachment must be 25 MB or smaller.",
    };
  }

  const supabase = await createClient();

  // Verify ownership of the daily note
  const { data: noteRow, error: noteErr } = await supabase
    .from("daily_notes")
    .select("id")
    .eq("id", noteId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();

  if (noteErr || !noteRow) {
    return { success: false, error: "Daily note not found." };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const storagePath = `${user.id}/end-note/${noteId}/${Date.now()}-${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from(PRIVATE_END_NOTE_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return { success: false, error: uploadErr.message };
  }

  const { data: attRow, error: attErr } = await supabase
    .from("attachments")
    .insert({
      user_id: user.id,
      owner_record_type: "daily_note",
      owner_record_id: noteId,
      storage_bucket: PRIVATE_END_NOTE_BUCKET,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
    })
    .select(
      "id, owner_record_type, owner_record_id, storage_path, file_name, mime_type, size_bytes, created_at"
    )
    .single();

  if (attErr || !attRow) {
    await supabase.storage.from(PRIVATE_END_NOTE_BUCKET).remove([storagePath]);
    return {
      success: false,
      error: attErr?.message ?? "Unable to save attachment metadata.",
    };
  }

  const { data: signed } = await supabase.storage
    .from(PRIVATE_END_NOTE_BUCKET)
    .createSignedUrl(storagePath, 3600);

  revalidatePath("/end-note");

  return {
    success: true,
    data: {
      id: attRow.id as string,
      ownerRecordType: "daily_note",
      ownerRecordId: attRow.owner_record_id as string,
      fileName: attRow.file_name as string,
      mimeType: attRow.mime_type as string,
      sizeBytes: Number(attRow.size_bytes),
      storagePath: attRow.storage_path as string,
      signedUrl: signed?.signedUrl ?? null,
      createdAt: attRow.created_at as string,
    },
  };
}

export async function deleteDailyNoteAttachmentAction(
  attachmentId: string
): Promise<EndNoteActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: att, error: fetchErr } = await supabase
    .from("attachments")
    .select("id, storage_bucket, storage_path")
    .eq("id", attachmentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !att) {
    return { success: false, error: "Attachment not found." };
  }

  const targetBucket =
    (att.storage_bucket as string) || PRIVATE_END_NOTE_BUCKET;
  const targetPath = att.storage_path as string;

  await supabase.storage.from(targetBucket).remove([targetPath]);
  invalidateCachedStorageUrl(targetBucket, targetPath, user.id);

  const { error: delErr } = await supabase
    .from("attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("user_id", user.id);

  if (delErr) {
    return { success: false, error: delErr.message };
  }

  revalidatePath("/end-note");
  return { success: true };
}

export async function createDashboardTaskAction(input: {
  scheduledDate: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  isFocus?: boolean;
}): Promise<EndNoteActionResult<DailyActivityRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const profile = await resolveUserProfileContext(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    input.scheduledDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize daily note for this date.",
    };
  }

  return createDailyActivityAction({
    dailyNoteId: note.id,
    scheduledDate: input.scheduledDate,
    title: input.title,
    notes: input.description,
    activityKind: "planned",
    priority: input.priority,
    status: "pending",
    isFocus: Boolean(input.isFocus),
  });
}

export async function getEndNoteDetailAction(localDate: string): Promise<
  EndNoteActionResult<{
    note: DailyNoteRecord;
    activities: DailyActivityRecord[];
    attachments: EndNoteAttachment[];
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
    return { success: false, error: "Invalid calendar date." };
  }

  const detail = await getEndNoteDetailByDate(user.id, localDate);
  if (!detail) {
    return {
      success: false,
      error: "No END Note found for this date.",
    };
  }

  return { success: true, data: detail };
}

export async function getTaskHistoryAction(
  input: GetTaskHistoryInput
): Promise<EndNoteActionResult<TaskHistoryRecord[]>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = getTaskHistorySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task history request.",
    };
  }

  const { records, error } = await getTaskHistoryForActivity(
    user.id,
    parsed.data
  );

  if (error) {
    return {
      success: false,
      error,
    };
  }

  return { success: true, data: records };
}
