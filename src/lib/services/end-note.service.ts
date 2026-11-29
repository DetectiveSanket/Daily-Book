import { getDayOfYear, parseISO } from "date-fns";
import { getSloganForDay } from "@/lib/constants/slogans";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  CustomNoteSection,
  DailyActivityRecord,
  DailyNoteLifecycleStatus,
  DailyNoteMood,
  DailyNoteRecord,
  DailyNoteSummaryItem,
  EndNoteAttachment,
  EndNoteWorkspaceSeed,
} from "@/types/end-note";

export const PRIVATE_END_NOTE_BUCKET = "personal-growth-private";

interface DailyNoteRow {
  id: string;
  user_id: string;
  local_date: string;
  timezone: string;
  title: string | null;
  slogan: string | null;
  overall_summary: string | null;
  accomplishments_note: string | null;
  pending_note: string | null;
  went_well_note: string | null;
  challenges_note: string | null;
  learning_note: string | null;
  unplanned_note: string | null;
  tomorrow_note: string | null;
  mood: DailyNoteMood | null;
  day_rating: number | null;
  lifecycle_status: DailyNoteLifecycleStatus;
  reviewed_at: string | null;
  custom_sections?: unknown;
  created_at: string;
  updated_at: string;
}

interface DailyActivityRow {
  id: string;
  daily_note_id: string;
  task_id: string | null;
  carried_from_activity_id: string | null;
  title: string;
  notes: string | null;
  activity_kind: ActivityKind;
  section_key: string;
  scheduled_date: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  is_focus: boolean;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface TaskMetaRow {
  id: string;
  original_scheduled_date: string;
  postponement_count: number;
}

interface AttachmentRow {
  id: string;
  owner_record_type: "daily_note" | "daily_activity";
  owner_record_id: string;
  storage_bucket: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

function parseCustomSections(raw: unknown): CustomNoteSection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null
    )
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id ? item.id : `sec-${idx}`,
      title: typeof item.title === "string" ? item.title : "",
      content: typeof item.content === "string" ? item.content : "",
    }));
}

function mapNoteRow(row: DailyNoteRow): DailyNoteRecord {
  return {
    id: row.id,
    userId: row.user_id,
    localDate: row.local_date,
    timezone: row.timezone,
    title: row.title ?? "",
    slogan: row.slogan ?? "",
    overallSummary: row.overall_summary ?? "",
    accomplishmentsNote: row.accomplishments_note ?? "",
    pendingNote: row.pending_note ?? "",
    wentWellNote: row.went_well_note ?? "",
    challengesNote: row.challenges_note ?? "",
    learningNote: row.learning_note ?? "",
    unplannedNote: row.unplanned_note ?? "",
    tomorrowNote: row.tomorrow_note ?? "",
    mood: row.mood ?? null,
    dayRating: row.day_rating ?? null,
    lifecycleStatus: row.lifecycle_status ?? "draft",
    reviewedAt: row.reviewed_at ?? null,
    customSections: parseCustomSections(row.custom_sections),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const BASE_NOTE_COLUMNS = [
  "id",
  "user_id",
  "local_date",
  "timezone",
  "title",
  "slogan",
  "overall_summary",
  "accomplishments_note",
  "pending_note",
  "went_well_note",
  "challenges_note",
  "learning_note",
  "unplanned_note",
  "tomorrow_note",
  "mood",
  "day_rating",
  "lifecycle_status",
  "reviewed_at",
  "created_at",
  "updated_at",
].join(", ");

const FULL_NOTE_COLUMNS = `${BASE_NOTE_COLUMNS}, custom_sections`;

/**
 * Ensures one daily_notes row exists for (userId, localDate) and returns it.
 * Returns null if the database tables are not yet deployed.
 */
export async function ensureDailyNoteForDate(
  userId: string,
  localDate: string,
  timezone: string
): Promise<{ note: DailyNoteRecord | null; persistenceReady: boolean }> {
  if (!isSupabaseConfigured()) {
    return { note: null, persistenceReady: false };
  }

  const supabase = await createClient();

  let { data, error } = await supabase
    .from("daily_notes")
    .select(FULL_NOTE_COLUMNS)
    .eq("user_id", userId)
    .eq("local_date", localDate)
    .is("archived_at", null)
    .maybeSingle();

  // Graceful fallback if migration 000009 (custom_sections) hasn't been applied yet
  if (error && error.message.toLowerCase().includes("custom_sections")) {
    const fallback = await supabase
      .from("daily_notes")
      .select(BASE_NOTE_COLUMNS)
      .eq("user_id", userId)
      .eq("local_date", localDate)
      .is("archived_at", null)
      .maybeSingle();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return { note: null, persistenceReady: false };
  }

  if (!data) {
    const defaultSlogan = getSloganForDay(getDayOfYear(parseISO(localDate)));
    const { error: upsertError } = await supabase.from("daily_notes").upsert(
      {
        user_id: userId,
        local_date: localDate,
        timezone,
        slogan: defaultSlogan,
        lifecycle_status: "draft",
      },
      { onConflict: "user_id,local_date", ignoreDuplicates: true }
    );

    if (upsertError) {
      return { note: null, persistenceReady: false };
    }

    const refetch = await supabase
      .from("daily_notes")
      .select(FULL_NOTE_COLUMNS)
      .eq("user_id", userId)
      .eq("local_date", localDate)
      .is("archived_at", null)
      .maybeSingle();

    if (
      refetch.error &&
      refetch.error.message.toLowerCase().includes("custom_sections")
    ) {
      const refetchBase = await supabase
        .from("daily_notes")
        .select(BASE_NOTE_COLUMNS)
        .eq("user_id", userId)
        .eq("local_date", localDate)
        .is("archived_at", null)
        .maybeSingle();
      data = refetchBase.data;
    } else {
      data = refetch.data;
    }
  }

  if (!data) {
    return { note: null, persistenceReady: true };
  }

  return {
    note: mapNoteRow(data as unknown as DailyNoteRow),
    persistenceReady: true,
  };
}

export async function getEndNoteWorkspaceSeed(
  userId: string,
  selectedDate: string,
  todayDate: string,
  timezone: string
): Promise<EndNoteWorkspaceSeed> {
  const { note, persistenceReady } = await ensureDailyNoteForDate(
    userId,
    selectedDate,
    timezone
  );

  if (!persistenceReady || !note) {
    return {
      todayDate,
      selectedDate,
      timezone,
      persistenceReady,
      note: null,
      activities: [],
      attachments: [],
      summaries: [],
    };
  }

  const supabase = await createClient();

  const [activitiesRes, attachmentsRes, allNotesRes, allActivitiesRes, allAttachmentsRes] =
    await Promise.all([
      supabase
        .from("daily_activities")
        .select(
          "id, daily_note_id, task_id, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at"
        )
        .eq("user_id", userId)
        .eq("daily_note_id", note.id)
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("attachments")
        .select(
          "id, owner_record_type, owner_record_id, storage_bucket, storage_path, file_name, mime_type, size_bytes, created_at"
        )
        .eq("user_id", userId)
        .eq("owner_record_type", "daily_note")
        .eq("owner_record_id", note.id)
        .is("archived_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("daily_notes")
        .select(
          "id, local_date, title, slogan, overall_summary, learning_note, mood, day_rating, lifecycle_status, updated_at"
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("local_date", { ascending: false })
        .limit(365),
      supabase
        .from("daily_activities")
        .select("daily_note_id, activity_kind, status")
        .eq("user_id", userId)
        .is("archived_at", null),
      supabase
        .from("attachments")
        .select("owner_record_id")
        .eq("user_id", userId)
        .eq("owner_record_type", "daily_note")
        .is("archived_at", null),
    ]);

  const rawActivities = (activitiesRes.data ?? []) as DailyActivityRow[];
  const taskIds = Array.from(
    new Set(
      rawActivities
        .map((a) => a.task_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const taskMetaMap = new Map<string, TaskMetaRow>();
  if (taskIds.length > 0) {
    const { data: tasksData } = await supabase
      .from("tasks")
      .select("id, original_scheduled_date, postponement_count")
      .eq("user_id", userId)
      .in("id", taskIds);

    for (const row of (tasksData ?? []) as TaskMetaRow[]) {
      taskMetaMap.set(row.id, row);
    }
  }

  const activities: DailyActivityRecord[] = rawActivities.map((row) => {
    const taskMeta = row.task_id ? taskMetaMap.get(row.task_id) : undefined;
    return {
      id: row.id,
      dailyNoteId: row.daily_note_id,
      taskId: row.task_id,
      carriedFromActivityId: row.carried_from_activity_id,
      title: row.title,
      notes: row.notes ?? "",
      activityKind: row.activity_kind,
      sectionKey: row.section_key,
      scheduledDate: row.scheduled_date,
      priority: row.priority,
      status: row.status,
      isFocus: row.is_focus,
      sortOrder: row.sort_order,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      originalScheduledDate: taskMeta?.original_scheduled_date ?? null,
      postponementCount: taskMeta?.postponement_count ?? 0,
    };
  });

  const rawAttachments = (attachmentsRes.data ?? []) as AttachmentRow[];
  const attachments: EndNoteAttachment[] = await Promise.all(
    rawAttachments.map(async (att) => {
      const { data: signed } = await supabase.storage
        .from(att.storage_bucket || PRIVATE_END_NOTE_BUCKET)
        .createSignedUrl(att.storage_path, 3600);
      return {
        id: att.id,
        ownerRecordType: att.owner_record_type,
        ownerRecordId: att.owner_record_id,
        fileName: att.file_name,
        mimeType: att.mime_type,
        sizeBytes: att.size_bytes,
        storagePath: att.storage_path,
        signedUrl: signed?.signedUrl ?? null,
        createdAt: att.created_at,
      };
    })
  );

  // Aggregate activity and attachment counts per note for All END Notes view
  const countsByNote = new Map<
    string,
    {
      planned: number;
      completed: number;
      pending: number;
      postponed: number;
      unplanned: number;
    }
  >();

  for (const act of (allActivitiesRes.data ?? []) as Array<{
    daily_note_id: string;
    activity_kind: ActivityKind;
    status: ActivityStatus;
  }>) {
    const curr = countsByNote.get(act.daily_note_id) ?? {
      planned: 0,
      completed: 0,
      pending: 0,
      postponed: 0,
      unplanned: 0,
    };
    if (act.activity_kind === "planned") curr.planned += 1;
    if (act.activity_kind === "unplanned") curr.unplanned += 1;
    if (act.status === "completed") curr.completed += 1;
    if (act.status === "pending" || act.status === "in_progress")
      curr.pending += 1;
    if (act.status === "postponed") curr.postponed += 1;
    countsByNote.set(act.daily_note_id, curr);
  }

  const attCountByNote = new Map<string, number>();
  for (const att of (allAttachmentsRes.data ?? []) as Array<{
    owner_record_id: string;
  }>) {
    attCountByNote.set(
      att.owner_record_id,
      (attCountByNote.get(att.owner_record_id) ?? 0) + 1
    );
  }

  const summaries: DailyNoteSummaryItem[] = (
    (allNotesRes.data ?? []) as Array<{
      id: string;
      local_date: string;
      title: string | null;
      slogan: string | null;
      overall_summary: string | null;
      learning_note: string | null;
      mood: DailyNoteMood | null;
      day_rating: number | null;
      lifecycle_status: DailyNoteLifecycleStatus;
      updated_at: string;
    }>
  ).map((n) => {
    const c = countsByNote.get(n.id) ?? {
      planned: 0,
      completed: 0,
      pending: 0,
      postponed: 0,
      unplanned: 0,
    };
    return {
      id: n.id,
      localDate: n.local_date,
      title: n.title ?? "",
      slogan: n.slogan ?? "",
      overallSummary: n.overall_summary ?? "",
      learningNote: n.learning_note ?? "",
      mood: n.mood ?? null,
      dayRating: n.day_rating ?? null,
      lifecycleStatus: n.lifecycle_status ?? "draft",
      plannedCount: c.planned,
      completedCount: c.completed,
      pendingCount: c.pending,
      postponedCount: c.postponed,
      unplannedCount: c.unplanned,
      attachmentCount: attCountByNote.get(n.id) ?? 0,
      updatedAt: n.updated_at,
    };
  });

  return {
    todayDate,
    selectedDate,
    timezone,
    persistenceReady: true,
    note,
    activities,
    attachments,
    summaries,
  };
}
