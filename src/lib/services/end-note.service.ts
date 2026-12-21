import { getDayOfYear, parseISO } from "date-fns";
import { getSloganForDay } from "@/lib/constants/slogans";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/auth.service";
import {
  generateRecurringOccurrencesForUser,
  listRecurrenceRulesForUser,
} from "@/lib/services/recurrence.service";
import { createClient } from "@/lib/supabase/server";
import {
  makeBucketPathKey,
  resolvePrivateStorageSignedUrls,
} from "@/lib/supabase/storage-urls";
import { addDaysToIsoDate } from "@/lib/utils/date";
import {
  parseTaskStatusOverrides,
  resolveOverriddenStatus,
  shouldAutoCarryForwardStatus,
} from "@/lib/utils/tasks-hub";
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
  TaskHistoryEventType,
  TaskHistoryRecord,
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

interface JoinedTaskMeta {
  original_scheduled_date?: string | null;
  postponement_count?: number | null;
}

interface DailyActivityRow {
  id: string;
  daily_note_id: string;
  task_id: string | null;
  recurrence_rule_id: string | null;
  occurrence_key: string | null;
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
  tasks?: JoinedTaskMeta | JoinedTaskMeta[] | null;
}

function extractJoinedTaskMeta(
  joined: DailyActivityRow["tasks"]
): JoinedTaskMeta | undefined {
  if (!joined) return undefined;
  return Array.isArray(joined) ? joined[0] : joined;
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
): Promise<{
  note: DailyNoteRecord | null;
  persistenceReady: boolean;
  persistenceError?: string;
}> {
  if (!isSupabaseConfigured()) {
    return {
      note: null,
      persistenceReady: false,
      persistenceError: "Supabase environment variables are not configured.",
    };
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
    return {
      note: null,
      persistenceReady: false,
      persistenceError: error.message,
    };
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
      return {
        note: null,
        persistenceReady: false,
        persistenceError: upsertError.message,
      };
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

/**
 * Carries forward a single activity to `targetDate`, preserving its original
 * scheduled date and postponement history without duplicating canonical tasks.
 */
export async function carryForwardActivityToDate(params: {
  userId: string;
  activityId: string;
  targetDate: string;
  timezone: string;
  reason?: string;
  pinAsFocus?: boolean;
}): Promise<{ success: boolean; error?: string; targetDate?: string }> {
  const {
    userId,
    activityId,
    targetDate,
    timezone,
    reason,
    pinAsFocus,
  } = params;
  const supabase = await createClient();

  const { data: activity, error: actErr } = await supabase
    .from("daily_activities")
    .select(
      "id, daily_note_id, task_id, title, notes, activity_kind, priority, status, scheduled_date, is_focus"
    )
    .eq("id", activityId)
    .eq("user_id", userId)
    .is("archived_at", null)
    .maybeSingle();

  if (actErr || !activity) {
    return { success: false, error: "Activity not found." };
  }

  const fromDate = activity.scheduled_date as string;
  if (targetDate === fromDate) {
    if (pinAsFocus) {
      await supabase
        .from("daily_activities")
        .update({ is_focus: true, status: "pending", completed_at: null })
        .eq("id", activityId)
        .eq("user_id", userId);
      return { success: true, targetDate };
    }
    return {
      success: false,
      error: "Please pick a different date than the current scheduled date.",
    };
  }

  const { note: targetNote, persistenceReady } = await ensureDailyNoteForDate(
    userId,
    targetDate,
    timezone
  );

  if (!persistenceReady || !targetNote) {
    return {
      success: false,
      error: "Unable to initialize target date's END Note.",
    };
  }

  let taskId = activity.task_id as string | null;

  if (!taskId) {
    const { data: createdTask, error: taskCreateErr } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        title: activity.title as string,
        description: (activity.notes as string | null) ?? null,
        priority: activity.priority as string,
        status: "pending",
        source: "end_note",
        original_scheduled_date: fromDate,
        current_scheduled_date: targetDate,
        postponement_count: 1,
      })
      .select("id")
      .single();

    if (taskCreateErr || !createdTask) {
      return {
        success: false,
        error: taskCreateErr?.message ?? "Unable to create canonical task.",
      };
    }

    taskId = createdTask.id as string;
  } else {
    const { data: existingTask } = await supabase
      .from("tasks")
      .select("postponement_count")
      .eq("id", taskId)
      .eq("user_id", userId)
      .single();

    const nextPostponementCount =
      Number(existingTask?.postponement_count ?? 0) + 1;

    await supabase
      .from("tasks")
      .update({
        current_scheduled_date: targetDate,
        status: "pending",
        completed_at: null,
        postponement_count: nextPostponementCount,
      })
      .eq("id", taskId)
      .eq("user_id", userId);
  }

  await supabase
    .from("daily_activities")
    .update({
      task_id: taskId,
      status: "postponed",
      completed_at: null,
    })
    .eq("id", activityId)
    .eq("user_id", userId);

  const { data: existingTargetActivity } = await supabase
    .from("daily_activities")
    .select("id")
    .eq("user_id", userId)
    .eq("task_id", taskId)
    .eq("scheduled_date", targetDate)
    .is("archived_at", null)
    .maybeSingle();

  let targetActivityId: string | null = null;

  const nextIsFocus = pinAsFocus ? true : Boolean(activity.is_focus);

  if (existingTargetActivity?.id) {
    await supabase
      .from("daily_activities")
      .update({
        daily_note_id: targetNote.id,
        carried_from_activity_id: activityId,
        status: "pending",
        is_focus: nextIsFocus,
        completed_at: null,
      })
      .eq("id", existingTargetActivity.id)
      .eq("user_id", userId);
    targetActivityId = existingTargetActivity.id as string;
  } else {
    const { data: insertedTarget, error: insertTargetErr } = await supabase
      .from("daily_activities")
      .insert({
        user_id: userId,
        daily_note_id: targetNote.id,
        task_id: taskId,
        carried_from_activity_id: activityId,
        title: activity.title as string,
        notes: (activity.notes as string | null) ?? null,
        activity_kind: "planned",
        section_key: "todays_plan",
        scheduled_date: targetDate,
        priority: activity.priority as string,
        status: "pending",
        is_focus: nextIsFocus,
      })
      .select("id")
      .single();

    if (insertTargetErr) {
      return { success: false, error: insertTargetErr.message };
    }
    targetActivityId = insertedTarget?.id as string;
  }

  await supabase.from("task_history").insert([
    {
      user_id: userId,
      task_id: taskId,
      daily_activity_id: activityId,
      event_type: "postponed",
      from_date: fromDate,
      to_date: targetDate,
      previous_status: activity.status as string,
      new_status: "postponed",
      reason: reason || null,
    },
    {
      user_id: userId,
      task_id: taskId,
      daily_activity_id: targetActivityId,
      event_type: "carried_forward",
      from_date: fromDate,
      to_date: targetDate,
      previous_status: "postponed",
      new_status: "pending",
      reason: reason || null,
    },
  ]);

  return { success: true, targetDate };
}

/**
 * Carries forward all remaining pending/in_progress activities of a daily note
 * to the next calendar day (`fromDate + 1`).
 */
export async function carryForwardPendingForNote(
  userId: string,
  noteId: string,
  fromDate: string,
  timezone: string
): Promise<{ carriedCount: number; targetDate: string }> {
  const targetDate = addDaysToIsoDate(fromDate, 1);
  const supabase = await createClient();

  const [{ data: pendingRows }, authRes] = await Promise.all([
    supabase
      .from("daily_activities")
      .select("id, task_id, status")
      .eq("user_id", userId)
      .eq("daily_note_id", noteId)
      .in("status", ["pending", "in_progress"])
      .is("archived_at", null),
    getCurrentUser(),
  ]);

  const statusOverrides = parseTaskStatusOverrides(
    authRes?.user_metadata?.task_status_overrides
  );

  let carriedCount = 0;
  for (const row of (pendingRows ?? []) as Array<{
    id: string;
    task_id: string | null;
    status: ActivityStatus;
  }>) {
    const effective = resolveOverriddenStatus(
      row.status,
      statusOverrides,
      row.id,
      row.task_id
    );
    if (!shouldAutoCarryForwardStatus(effective)) continue;

    const res = await carryForwardActivityToDate({
      userId,
      activityId: row.id,
      targetDate,
      timezone,
      reason: "Auto carried forward at end of day",
    });
    if (res.success) carriedCount += 1;
  }

  return { carriedCount, targetDate };
}

/**
 * Automatically carries forward any past-date pending/in_progress activities
 * (`scheduled_date < todayDate`) into `todayDate` when the user opens today's END Note.
 */
async function autoCarryForwardPastPendingToDate(
  userId: string,
  todayDate: string,
  timezone: string,
  prefetchedPastPending?: ReadonlyArray<{
    id: string;
    task_id: string | null;
    status: ActivityStatus;
  }>,
  statusOverridesArg?: ReturnType<typeof parseTaskStatusOverrides>
): Promise<void> {
  let pastPending = prefetchedPastPending;
  let statusOverrides = statusOverridesArg;

  if (!pastPending || !statusOverrides) {
    const supabase = await createClient();
    const [{ data }, authRes] = await Promise.all([
      supabase
        .from("daily_activities")
        .select("id, task_id, status")
        .eq("user_id", userId)
        .lt("scheduled_date", todayDate)
        .in("status", ["pending", "in_progress"])
        .is("archived_at", null)
        .limit(50),
      getCurrentUser(),
    ]);
    pastPending = (data ?? []) as Array<{
      id: string;
      task_id: string | null;
      status: ActivityStatus;
    }>;
    statusOverrides = parseTaskStatusOverrides(
      authRes?.user_metadata?.task_status_overrides
    );
  }

  for (const row of pastPending) {
    const effective = resolveOverriddenStatus(
      row.status,
      statusOverrides,
      row.id,
      row.task_id
    );
    if (!shouldAutoCarryForwardStatus(effective)) continue;

    await carryForwardActivityToDate({
      userId,
      activityId: row.id,
      targetDate: todayDate,
      timezone,
      reason: "Auto carried forward from previous day",
    });
  }
}

export async function getEndNoteWorkspaceSeed(
  userId: string,
  selectedDate: string,
  todayDate: string,
  timezone: string
): Promise<EndNoteWorkspaceSeed> {
  const supabase = await createClient();

  // Stage 1: Resolve target daily note, recurrence rules, and past-pending
  // carry-forward check concurrently instead of 3 sequential waterfalls.
  const [ensuredNote, initialRules, pastPendingRes, currentUser] =
    await Promise.all([
      ensureDailyNoteForDate(userId, selectedDate, timezone),
      listRecurrenceRulesForUser(userId),
      selectedDate === todayDate
        ? supabase
            .from("daily_activities")
            .select("id, task_id, status")
            .eq("user_id", userId)
            .lt("scheduled_date", todayDate)
            .in("status", ["pending", "in_progress"])
            .is("archived_at", null)
            .limit(50)
        : Promise.resolve({ data: [] }),
      getCurrentUser(),
    ]);

  const { note, persistenceReady, persistenceError } = ensuredNote;

  if (!persistenceReady || !note) {
    return {
      todayDate,
      selectedDate,
      timezone,
      persistenceReady,
      persistenceError,
      note: null,
      activities: [],
      attachments: [],
      summaries: [],
      recurrenceRules: [],
    };
  }

  const statusOverrides = parseTaskStatusOverrides(
    currentUser?.user_metadata?.task_status_overrides
  );

  const pastPendingRows = (pastPendingRes.data ?? []) as Array<{
    id: string;
    task_id: string | null;
    status: ActivityStatus;
  }>;

  if (selectedDate === todayDate && pastPendingRows.length > 0) {
    await autoCarryForwardPastPendingToDate(
      userId,
      todayDate,
      timezone,
      pastPendingRows,
      statusOverrides
    );
  }

  const knownNotes = new Map<string, string>([[selectedDate, note.id]]);
  const { generatedCount } = await generateRecurringOccurrencesForUser({
    userId,
    todayDate,
    targetDate: selectedDate,
    timezone,
    prefetchedRules: initialRules,
    knownNoteIdsByDate: knownNotes,
  });

  // Only re-read recurrence_rules if new occurrences updated `last_generated_date`
  const recurrenceRulesPromise =
    generatedCount > 0
      ? listRecurrenceRulesForUser(userId)
      : Promise.resolve(initialRules);

  // Stage 2: Parallel workspace fetch — full columns ONLY for the selected
  // note's activities, and lightweight 3-column tuples for historical counts
  const [
    attachmentsRes,
    allNotesRes,
    noteActivitiesRes,
    activityCountsRes,
    allAttachmentsRes,
    recurrenceRules,
    domainsRes,
  ] = await Promise.all([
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
        "id, local_date, title, slogan, overall_summary, learning_note, went_well_note, challenges_note, tomorrow_note, mood, day_rating, lifecycle_status, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("local_date", { ascending: false })
      .limit(365),
    supabase
      .from("daily_activities")
      .select(
        "id, daily_note_id, task_id, recurrence_rule_id, occurrence_key, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at, tasks (original_scheduled_date, postponement_count)"
      )
      .eq("user_id", userId)
      .eq("daily_note_id", note.id)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("daily_activities")
      .select("daily_note_id, activity_kind, status")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("scheduled_date", { ascending: false })
      .limit(1000),
    supabase
      .from("attachments")
      .select("owner_record_id")
      .eq("user_id", userId)
      .eq("owner_record_type", "daily_note")
      .is("archived_at", null),
    recurrenceRulesPromise,
    supabase
      .from("domains")
      .select("id, name")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("sort_order", { ascending: true }),
  ]);

  const rawNoteActivities = (noteActivitiesRes.data ?? []) as DailyActivityRow[];

  const activities: DailyActivityRecord[] = rawNoteActivities.map((row) => {
    const taskMeta = extractJoinedTaskMeta(row.tasks);
    return {
      id: row.id,
      dailyNoteId: row.daily_note_id,
      taskId: row.task_id,
      recurrenceRuleId: row.recurrence_rule_id ?? null,
      occurrenceKey: row.occurrence_key ?? null,
      carriedFromActivityId: row.carried_from_activity_id,
      title: row.title,
      notes: row.notes ?? "",
      activityKind: row.activity_kind,
      sectionKey: row.section_key,
      scheduledDate: row.scheduled_date,
      priority: row.priority,
      status: resolveOverriddenStatus(
        row.status,
        statusOverrides,
        row.id,
        row.task_id
      ),
      isFocus: row.is_focus,
      sortOrder: row.sort_order,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      originalScheduledDate: taskMeta?.original_scheduled_date ?? null,
      postponementCount: Number(taskMeta?.postponement_count ?? 0),
    };
  });

  const rawAttachments = (attachmentsRes.data ?? []) as AttachmentRow[];
  const signedMap = await resolvePrivateStorageSignedUrls(
    rawAttachments.map((att) => ({
      bucket: att.storage_bucket || PRIVATE_END_NOTE_BUCKET,
      path: att.storage_path,
    })),
    userId
  );

  const attachments: EndNoteAttachment[] = rawAttachments.map((att) => {
    const bucket = att.storage_bucket || PRIVATE_END_NOTE_BUCKET;
    return {
      id: att.id,
      ownerRecordType: att.owner_record_type,
      ownerRecordId: att.owner_record_id,
      fileName: att.file_name,
      mimeType: att.mime_type,
      sizeBytes: att.size_bytes,
      storagePath: att.storage_path,
      signedUrl: signedMap.get(makeBucketPathKey(bucket, att.storage_path)) ?? null,
      createdAt: att.created_at,
    };
  });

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

  for (const act of (activityCountsRes.data ?? []) as Array<{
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
      went_well_note: string | null;
      challenges_note: string | null;
      tomorrow_note: string | null;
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
    const summaryText =
      n.overall_summary ||
      n.went_well_note ||
      n.challenges_note ||
      n.tomorrow_note ||
      "";
    return {
      id: n.id,
      localDate: n.local_date,
      title: n.title ?? "",
      slogan: n.slogan ?? "",
      overallSummary: summaryText,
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
    recurrenceRules,
    domains: domainsRes.error
      ? []
      : ((domainsRes.data ?? []) as Array<{ id: string; name: string }>),
  };
}

/**
 * Fetches full read-only detail (note, activities, and signed attachment URLs)
 * for an existing daily note without creating a new row if absent.
 */
export async function getEndNoteDetailByDate(
  userId: string,
  localDate: string
): Promise<{
  note: DailyNoteRecord;
  activities: DailyActivityRecord[];
  attachments: EndNoteAttachment[];
} | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  let { data, error } = await supabase
    .from("daily_notes")
    .select(FULL_NOTE_COLUMNS)
    .eq("user_id", userId)
    .eq("local_date", localDate)
    .is("archived_at", null)
    .maybeSingle();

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

  if (error || !data) return null;

  const note = mapNoteRow(data as unknown as DailyNoteRow);

  const [activitiesRes, attachmentsRes, detailAuthRes] = await Promise.all([
    supabase
      .from("daily_activities")
      .select(
        "id, daily_note_id, task_id, recurrence_rule_id, occurrence_key, carried_from_activity_id, title, notes, activity_kind, section_key, scheduled_date, priority, status, is_focus, sort_order, completed_at, created_at, updated_at, tasks (original_scheduled_date, postponement_count)"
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
    getCurrentUser(),
  ]);

  const statusOverrides = parseTaskStatusOverrides(
    detailAuthRes?.user_metadata?.task_status_overrides
  );

  const rawActivities = (activitiesRes.data ?? []) as DailyActivityRow[];

  const activities: DailyActivityRecord[] = rawActivities.map((row) => {
    const taskMeta = extractJoinedTaskMeta(row.tasks);
    return {
      id: row.id,
      dailyNoteId: row.daily_note_id,
      taskId: row.task_id,
      recurrenceRuleId: row.recurrence_rule_id ?? null,
      occurrenceKey: row.occurrence_key ?? null,
      carriedFromActivityId: row.carried_from_activity_id,
      title: row.title,
      notes: row.notes ?? "",
      activityKind: row.activity_kind,
      sectionKey: row.section_key,
      scheduledDate: row.scheduled_date,
      priority: row.priority,
      status: resolveOverriddenStatus(
        row.status,
        statusOverrides,
        row.id,
        row.task_id
      ),
      isFocus: row.is_focus,
      sortOrder: row.sort_order,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      originalScheduledDate: taskMeta?.original_scheduled_date ?? null,
      postponementCount: Number(taskMeta?.postponement_count ?? 0),
    };
  });

  const rawAttachments = (attachmentsRes.data ?? []) as AttachmentRow[];
  const signedMap = await resolvePrivateStorageSignedUrls(
    rawAttachments.map((att) => ({
      bucket: att.storage_bucket || PRIVATE_END_NOTE_BUCKET,
      path: att.storage_path,
    })),
    userId
  );

  const attachments: EndNoteAttachment[] = rawAttachments.map((att) => {
    const bucket = att.storage_bucket || PRIVATE_END_NOTE_BUCKET;
    return {
      id: att.id,
      ownerRecordType: att.owner_record_type,
      ownerRecordId: att.owner_record_id,
      fileName: att.file_name,
      mimeType: att.mime_type,
      sizeBytes: att.size_bytes,
      storagePath: att.storage_path,
      signedUrl: signedMap.get(makeBucketPathKey(bucket, att.storage_path)) ?? null,
      createdAt: att.created_at,
    };
  });

  return { note, activities, attachments };
}

interface TaskHistoryRow {
  id: string;
  task_id: string | null;
  daily_activity_id: string | null;
  event_type: TaskHistoryEventType;
  from_date: string | null;
  to_date: string | null;
  previous_status: string | null;
  new_status: string | null;
  previous_priority: string | null;
  new_priority: string | null;
  reason: string | null;
  created_at: string;
}

const EVENT_TIEBREAK_ORDER: Record<TaskHistoryEventType, number> = {
  created: 0,
  status_changed: 1,
  priority_changed: 2,
  rescheduled: 3,
  postponed: 4,
  carried_forward: 5,
  completed: 6,
  reopened: 7,
  archived: 8,
};

/**
 * Sorts task history records chronologically (oldest first) with a
 * deterministic causal tie-breaker for events written in the same batch.
 */
export function sortTaskHistoryChronologically(
  records: TaskHistoryRecord[]
): TaskHistoryRecord[] {
  return [...records].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return timeA - timeB;
    }
    if (a.createdAt !== b.createdAt) {
      return a.createdAt.localeCompare(b.createdAt);
    }
    const orderA = EVENT_TIEBREAK_ORDER[a.eventType] ?? 99;
    const orderB = EVENT_TIEBREAK_ORDER[b.eventType] ?? 99;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * Fetches chronological task_history audit records for a specific task or
 * daily activity, scoped strictly to the authenticated user.
 */
export async function getTaskHistoryForActivity(
  userId: string,
  params: { taskId?: string | null; activityId?: string | null }
): Promise<{ records: TaskHistoryRecord[]; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { records: [] };
  }

  const supabase = await createClient();
  let resolvedTaskId = params.taskId ?? null;
  const activityId = params.activityId ?? null;

  if (activityId) {
    const { data: activityRow, error: activityErr } = await supabase
      .from("daily_activities")
      .select("id, task_id")
      .eq("id", activityId)
      .eq("user_id", userId)
      .maybeSingle();

    if (activityErr) {
      return { records: [], error: activityErr.message };
    }

    if (!resolvedTaskId && activityRow?.task_id) {
      resolvedTaskId = activityRow.task_id as string;
    }

    if (!resolvedTaskId && !activityRow) {
      return { records: [] };
    }
  }

  if (!resolvedTaskId && !activityId) {
    return { records: [] };
  }

  let query = supabase
    .from("task_history")
    .select(
      "id, task_id, daily_activity_id, event_type, from_date, to_date, previous_status, new_status, previous_priority, new_priority, reason, created_at"
    )
    .eq("user_id", userId);

  if (resolvedTaskId && activityId) {
    query = query.or(
      `task_id.eq.${resolvedTaskId},daily_activity_id.eq.${activityId}`
    );
  } else if (resolvedTaskId) {
    query = query.eq("task_id", resolvedTaskId);
  } else if (activityId) {
    query = query.eq("daily_activity_id", activityId);
  }

  const { data, error } = await query
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    return { records: [], error: error.message };
  }

  const mapped: TaskHistoryRecord[] = ((data ?? []) as TaskHistoryRow[]).map(
    (row) => ({
      id: row.id,
      taskId: row.task_id,
      dailyActivityId: row.daily_activity_id,
      eventType: row.event_type,
      fromDate: row.from_date,
      toDate: row.to_date,
      previousStatus: row.previous_status,
      newStatus: row.new_status,
      previousPriority: row.previous_priority,
      newPriority: row.new_priority,
      reason: row.reason,
      createdAt: row.created_at,
    })
  );

  return { records: sortTaskHistoryChronologically(mapped) };
}
