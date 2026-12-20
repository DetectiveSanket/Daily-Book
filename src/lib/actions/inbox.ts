"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { ensureDailyNoteForDate } from "@/lib/services/end-note.service";
import {
  mapInboxItemRow,
  PRIVATE_INBOX_BUCKET,
} from "@/lib/services/inbox.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { createClient } from "@/lib/supabase/server";
import { invalidateCachedStorageUrl } from "@/lib/supabase/storage-urls";
import {
  addInboxToEndNoteSchema,
  convertInboxToLearningSchema,
  convertInboxToTaskSchema,
  createInboxItemSchema,
  updateInboxItemSchema,
  type AddInboxToEndNoteInput,
  type ConvertInboxToLearningInput,
  type ConvertInboxToTaskInput,
  type CreateInboxItemInput,
  type UpdateInboxItemInput,
} from "@/lib/validations/inbox";
import type { InboxAttachment, InboxItemRecord } from "@/types/inbox";

export interface InboxActionResult<T = void> {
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

const MAX_ATTACHMENT_BYTES = 26214400; // 25 MB

function isMissingColumnError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("schema cache") ||
    (lower.includes("column") && lower.includes("does not exist"))
  );
}

function revalidateInboxPaths() {
  revalidatePath("/inbox");
  revalidatePath("/home");
  revalidatePath("/tasks");
  revalidatePath("/end-note");
  revalidatePath("/learning");
}

function buildCombinedNotes(
  content: string | null,
  externalUrl: string | null
): string | null {
  const parts: string[] = [];
  if (content && content.trim()) parts.push(content.trim());
  if (externalUrl && externalUrl.trim())
    parts.push(`Reference: ${externalUrl.trim()}`);
  return parts.length > 0 ? parts.join("\n\n") : null;
}

export async function getUnprocessedInboxCountAction(): Promise<number> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("inbox_items")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "new")
    .is("archived_at", null);

  if (error) return 0;
  return count ?? 0;
}

export async function createInboxItemAction(
  input: CreateInboxItemInput
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createInboxItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid inbox item.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const normalizedUrl = d.externalUrl?.trim() || null;

  const payload: Record<string, unknown> = {
    user_id: user.id,
    title: d.title,
    content: d.content || null,
    suggested_type: d.suggestedType,
    priority: d.priority ?? null,
    external_url: normalizedUrl,
    status: "new",
  };

  let { data, error } = await supabase
    .from("inbox_items")
    .insert(payload)
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackPayload: Record<string, unknown> = {
      user_id: user.id,
      title: d.title,
      content: buildCombinedNotes(d.content || null, normalizedUrl),
      suggested_type:
        d.suggestedType === "idea" || d.suggestedType === "link"
          ? "note"
          : d.suggestedType,
      status: "new",
    };
    const retry = await supabase
      .from("inbox_items")
      .insert(fallbackPayload)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to capture item.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function uploadInboxAttachmentAction(
  formData: FormData
): Promise<InboxActionResult<InboxAttachment>> {
  const user = await requireAuthenticatedUser("/login");
  const inboxItemId = formData.get("inboxItemId");
  const file = formData.get("file");

  if (typeof inboxItemId !== "string" || !inboxItemId) {
    return { success: false, error: "Missing inbox item reference." };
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
  const { data: itemRow, error: itemErr } = await supabase
    .from("inbox_items")
    .select("id")
    .eq("id", inboxItemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (itemErr || !itemRow) {
    return { success: false, error: "Inbox item not found." };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const storagePath = `${user.id}/inbox/${inboxItemId}/${Date.now()}-${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from(PRIVATE_INBOX_BUCKET)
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
      owner_record_type: "inbox_item",
      owner_record_id: inboxItemId,
      storage_bucket: PRIVATE_INBOX_BUCKET,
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
    await supabase.storage.from(PRIVATE_INBOX_BUCKET).remove([storagePath]);
    return {
      success: false,
      error: attErr?.message ?? "Unable to save attachment metadata.",
    };
  }

  const { data: signed } = await supabase.storage
    .from(PRIVATE_INBOX_BUCKET)
    .createSignedUrl(storagePath, 3600);

  revalidateInboxPaths();

  return {
    success: true,
    data: {
      id: attRow.id as string,
      ownerRecordType: "inbox_item",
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

export async function deleteInboxAttachmentAction(
  attachmentId: string
): Promise<InboxActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: att, error: fetchErr } = await supabase
    .from("attachments")
    .select("id, storage_bucket, storage_path")
    .eq("id", attachmentId)
    .eq("user_id", user.id)
    .eq("owner_record_type", "inbox_item")
    .maybeSingle();

  if (fetchErr || !att) {
    return { success: false, error: "Attachment not found." };
  }

  const targetBucket = (att.storage_bucket as string) || PRIVATE_INBOX_BUCKET;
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

  revalidateInboxPaths();
  return { success: true };
}

export async function updateInboxItemAction(
  input: UpdateInboxItemInput
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateInboxItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid update payload.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title;
  if (d.content !== undefined) patch.content = d.content || null;
  if (d.suggestedType !== undefined) patch.suggested_type = d.suggestedType;
  if (d.priority !== undefined) patch.priority = d.priority;
  if (d.externalUrl !== undefined)
    patch.external_url = d.externalUrl?.trim() || null;

  const { data, error } = await supabase
    .from("inbox_items")
    .update(patch)
    .eq("id", d.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to update inbox item.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function markInboxItemProcessedAction(
  id: string
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inbox_items")
    .update({
      status: "processed",
      processed_at: new Date().toISOString(),
      archived_at: null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to mark item as processed.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function reopenInboxItemAction(
  id: string
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inbox_items")
    .update({
      status: "new",
      processed_at: null,
      archived_at: null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to reopen inbox item.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function archiveInboxItemAction(
  id: string
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inbox_items")
    .update({
      status: "archived",
      archived_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to archive inbox item.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function unarchiveInboxItemAction(
  id: string
): Promise<InboxActionResult<InboxItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("inbox_items")
    .select("processed_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const nextStatus = existing?.processed_at ? "processed" : "new";

  const { data, error } = await supabase
    .from("inbox_items")
    .update({
      status: nextStatus,
      archived_at: null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Failed to restore inbox item.",
    };
  }

  revalidateInboxPaths();
  return { success: true, data: mapInboxItemRow(data) };
}

export async function deleteInboxItemAction(
  id: string
): Promise<InboxActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  // Clean up any attached storage objects first
  const { data: atts } = await supabase
    .from("attachments")
    .select("id, storage_bucket, storage_path")
    .eq("user_id", user.id)
    .eq("owner_record_type", "inbox_item")
    .eq("owner_record_id", id);

  if (atts && atts.length > 0) {
    const paths = atts.map((a) => a.storage_path as string);
    await supabase.storage.from(PRIVATE_INBOX_BUCKET).remove(paths);
    for (const p of paths) {
      invalidateCachedStorageUrl(PRIVATE_INBOX_BUCKET, p, user.id);
    }
    await supabase
      .from("attachments")
      .delete()
      .eq("user_id", user.id)
      .eq("owner_record_type", "inbox_item")
      .eq("owner_record_id", id);
  }

  const { error } = await supabase
    .from("inbox_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateInboxPaths();
  return { success: true };
}

export async function convertInboxToTaskAction(
  input: ConvertInboxToTaskInput
): Promise<InboxActionResult<{ inboxItem: InboxItemRecord; taskId: string }>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = convertInboxToTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task conversion input.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const { data: item, error: itemErr } = await supabase
    .from("inbox_items")
    .select("*")
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (itemErr || !item) {
    return { success: false, error: "Inbox item not found." };
  }

  // Duplicate prevention: if already converted to a task that still exists
  if (item.converted_record_type === "task" && item.converted_record_id) {
    const { data: existingTask } = await supabase
      .from("tasks")
      .select("id")
      .eq("id", item.converted_record_id)
      .eq("user_id", user.id)
      .is("archived_at", null)
      .maybeSingle();

    if (existingTask) {
      return {
        success: false,
        error: "This inbox item has already been converted into a task.",
      };
    }
  }

  const profile = await resolveUserProfileContext(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    d.scheduledDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize daily note for the selected date.",
    };
  }

  const combinedNotes = buildCombinedNotes(
    (item.content as string | null) ?? null,
    (item.external_url as string | null) ?? null
  );

  const priority =
    d.priority ||
    (item.priority as "low" | "medium" | "high" | null) ||
    "medium";

  const { data: taskRow, error: taskErr } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: item.title as string,
      description: combinedNotes,
      priority,
      status: "pending",
      source: "inbox",
      original_scheduled_date: d.scheduledDate,
      current_scheduled_date: d.scheduledDate,
    })
    .select("id")
    .single();

  if (taskErr || !taskRow) {
    return {
      success: false,
      error: taskErr?.message ?? "Failed to create task.",
    };
  }

  const taskId = taskRow.id as string;

  const { data: actRow, error: actErr } = await supabase
    .from("daily_activities")
    .insert({
      user_id: user.id,
      daily_note_id: note.id,
      task_id: taskId,
      title: item.title as string,
      notes: combinedNotes,
      activity_kind: "planned",
      section_key: "todays_plan",
      scheduled_date: d.scheduledDate,
      priority,
      status: "pending",
      is_focus: d.isFocus,
    })
    .select("id")
    .single();

  if (actErr || !actRow) {
    return {
      success: false,
      error: actErr?.message ?? "Task created but failed to link to daily plan.",
    };
  }

  await supabase.from("task_history").insert({
    user_id: user.id,
    task_id: taskId,
    daily_activity_id: actRow.id as string,
    event_type: "created",
    to_date: d.scheduledDate,
    new_status: "pending",
    new_priority: priority,
    reason: "Converted from Inbox",
  });

  const { data: updatedItem, error: updateErr } = await supabase
    .from("inbox_items")
    .update({
      status: "processed",
      processed_at: new Date().toISOString(),
      archived_at: null,
      converted_record_type: "task",
      converted_record_id: taskId,
    })
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateErr || !updatedItem) {
    return {
      success: false,
      error: updateErr?.message ?? "Task created, but failed to update inbox item.",
    };
  }

  revalidateInboxPaths();
  return {
    success: true,
    data: {
      inboxItem: mapInboxItemRow(updatedItem),
      taskId,
    },
  };
}

export async function convertInboxToLearningAction(
  input: ConvertInboxToLearningInput
): Promise<
  InboxActionResult<{ inboxItem: InboxItemRecord; learningItemId: string }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = convertInboxToLearningSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid learning conversion input.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const { data: item, error: itemErr } = await supabase
    .from("inbox_items")
    .select("*")
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (itemErr || !item) {
    return { success: false, error: "Inbox item not found." };
  }

  // Duplicate prevention
  if (
    item.converted_record_type === "learning_item" &&
    item.converted_record_id
  ) {
    const { data: existingLearning } = await supabase
      .from("learning_items")
      .select("id")
      .eq("id", item.converted_record_id)
      .eq("user_id", user.id)
      .is("archived_at", null)
      .maybeSingle();

    if (existingLearning) {
      return {
        success: false,
        error: "This inbox item has already been converted into a learning item.",
      };
    }
  }

  const priority =
    d.priority ||
    (item.priority as "low" | "medium" | "high" | null) ||
    "medium";

  const { data: learningRow, error: learningErr } = await supabase
    .from("learning_items")
    .insert({
      user_id: user.id,
      title: item.title as string,
      description: (item.content as string | null) ?? null,
      domain_id: d.domainId || null,
      priority,
      status: "pending",
      is_recommended: false,
    })
    .select("id")
    .single();

  if (learningErr || !learningRow) {
    return {
      success: false,
      error: learningErr?.message ?? "Failed to create learning item.",
    };
  }

  const learningItemId = learningRow.id as string;

  // If external_url is present, preserve it as a learning_reference
  const externalUrl = (item.external_url as string | null) ?? null;
  if (externalUrl) {
    await supabase.from("learning_references").insert({
      user_id: user.id,
      learning_item_id: learningItemId,
      title: item.title as string,
      url: externalUrl,
      reference_type: "article",
    });
  }

  const { data: updatedItem, error: updateErr } = await supabase
    .from("inbox_items")
    .update({
      status: "processed",
      processed_at: new Date().toISOString(),
      archived_at: null,
      converted_record_type: "learning_item",
      converted_record_id: learningItemId,
    })
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateErr || !updatedItem) {
    return {
      success: false,
      error:
        updateErr?.message ??
        "Learning item created, but failed to update inbox item.",
    };
  }

  revalidateInboxPaths();
  return {
    success: true,
    data: {
      inboxItem: mapInboxItemRow(updatedItem),
      learningItemId,
    },
  };
}

export async function addInboxToEndNoteAction(
  input: AddInboxToEndNoteInput
): Promise<
  InboxActionResult<{
    inboxItem: InboxItemRecord;
    recordId: string;
    recordType: "daily_activity" | "daily_note";
  }>
> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = addInboxToEndNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid END Note target.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const { data: item, error: itemErr } = await supabase
    .from("inbox_items")
    .select("*")
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (itemErr || !item) {
    return { success: false, error: "Inbox item not found." };
  }

  // Duplicate prevention
  if (
    (item.converted_record_type === "daily_activity" ||
      item.converted_record_type === "daily_note") &&
    item.converted_record_id
  ) {
    return {
      success: false,
      error: "This inbox item has already been added to an END Note.",
    };
  }

  const profile = await resolveUserProfileContext(user);
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    user.id,
    d.localDate,
    profile.timezone
  );

  if (!persistenceReady || !note) {
    return {
      success: false,
      error: "Unable to initialize END Note for the selected date.",
    };
  }

  const combinedNotes = buildCombinedNotes(
    (item.content as string | null) ?? null,
    (item.external_url as string | null) ?? null
  );

  let convertedType: "daily_activity" | "daily_note" = "daily_note";
  let convertedId: string = note.id;

  if (d.target === "unplanned_activity") {
    const priority =
      (item.priority as "low" | "medium" | "high" | null) || "medium";
    const { data: actRow, error: actErr } = await supabase
      .from("daily_activities")
      .insert({
        user_id: user.id,
        daily_note_id: note.id,
        title: item.title as string,
        notes: combinedNotes,
        activity_kind: "unplanned",
        section_key: "unplanned",
        scheduled_date: d.localDate,
        priority,
        status: "pending",
        is_focus: false,
      })
      .select("id")
      .single();

    if (actErr || !actRow) {
      return {
        success: false,
        error: actErr?.message ?? "Failed to add unplanned activity to END Note.",
      };
    }

    convertedType = "daily_activity";
    convertedId = actRow.id as string;
  } else {
    const columnMap = {
      learning_note: "learning_note",
      unplanned_note: "unplanned_note",
      overall_summary: "overall_summary",
      tomorrow_note: "tomorrow_note",
    } as const;
    const col = columnMap[d.target];

    const { data: currentNote } = await supabase
      .from("daily_notes")
      .select(col)
      .eq("id", note.id)
      .eq("user_id", user.id)
      .single();

    const existingText =
      (currentNote as Record<string, string | null> | null)?.[col] ?? "";
    const entryLine = [
      `• ${item.title as string}`,
      item.content ? `  ${String(item.content).trim()}` : null,
      item.external_url ? `  (${String(item.external_url).trim()})` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const nextText = existingText.trim()
      ? `${existingText.trim()}\n\n${entryLine}`
      : entryLine;

    const { error: noteUpdateErr } = await supabase
      .from("daily_notes")
      .update({ [col]: nextText })
      .eq("id", note.id)
      .eq("user_id", user.id);

    if (noteUpdateErr) {
      return {
        success: false,
        error: noteUpdateErr.message,
      };
    }
  }

  const { data: updatedItem, error: updateErr } = await supabase
    .from("inbox_items")
    .update({
      status: "processed",
      processed_at: new Date().toISOString(),
      archived_at: null,
      converted_record_type: convertedType,
      converted_record_id: convertedId,
    })
    .eq("id", d.inboxItemId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateErr || !updatedItem) {
    return {
      success: false,
      error:
        updateErr?.message ??
        "Added to END Note, but failed to update inbox item.",
    };
  }

  revalidateInboxPaths();
  return {
    success: true,
    data: {
      inboxItem: mapInboxItemRow(updatedItem),
      recordId: convertedId,
      recordType: convertedType,
    },
  };
}
