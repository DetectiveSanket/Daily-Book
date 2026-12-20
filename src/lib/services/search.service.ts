import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/auth.service";
import {
  isMissingToolVaultTableError,
  parseFallbackVaultItems,
} from "@/lib/services/tool-vault.service";
import { createClient } from "@/lib/supabase/server";
import {
  buildSearchSnippet,
  sanitizeSearchQuery,
} from "@/lib/utils/search-highlight";
import { isValidTaskHubTab } from "@/lib/utils/tasks-hub";
import type {
  SearchFilterParams,
  SearchResponse,
  SearchResultItem,
  SearchableModule,
} from "@/types/search";

interface TaskSearchRow {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: string;
  status: string;
  current_scheduled_date: string;
  updated_at: string;
}

interface DailyActivitySearchRow {
  id: string;
  task_id: string | null;
  title: string;
  notes: string | null;
  activity_kind: string;
  scheduled_date: string;
  priority: string;
  status: string;
  updated_at: string;
}

interface DailyNoteSearchRow {
  id: string;
  local_date: string;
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
  mood: string | null;
  day_rating: number | null;
  lifecycle_status: string;
  updated_at: string;
}

interface LearningItemSearchRow {
  id: string;
  title: string;
  description: string | null;
  personal_notes: string | null;
  priority: string;
  status: string;
  target_date: string | null;
  start_date: string | null;
  updated_at: string;
}

interface LearningJournalSearchRow {
  id: string;
  learning_item_id: string;
  entry_date: string;
  title: string | null;
  content: string | null;
  what_learned: string | null;
  what_understood: string | null;
  difficulties: string | null;
  key_concepts: string | null;
  practical_experiments: string | null;
  questions: string | null;
  next_steps: string | null;
  updated_at: string;
}

interface ToolVaultSearchRow {
  id: string;
  name: string;
  description: string;
  resource_kind: string;
  url: string | null;
  use_cases: string | null;
  discovered_from: string | null;
  try_status: string;
  updated_at: string;
}

interface InboxItemSearchRow {
  id: string;
  title: string;
  content: string | null;
  suggested_type: string;
  priority: string | null;
  external_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface MilestoneSearchRow {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  target_date: string | null;
  progress_note: string | null;
  updated_at: string;
}

const EMPTY_MODULE_COUNTS: Record<SearchableModule, number> = {
  tasks: 0,
  end_notes: 0,
  learning: 0,
  inbox: 0,
  milestones: 0,
};

type ModuleSearchSlice = {
  items: SearchResultItem[];
  count: number;
  hasMore: boolean;
};

async function searchTasksModule(
  userId: string,
  pattern: string,
  rawQuery: string,
  params: SearchFilterParams,
  sliceLimit: number,
  sliceOffset: number
): Promise<ModuleSearchSlice> {
  const supabase = await createClient();

  let tasksQuery = supabase
    .from("tasks")
    .select(
      "id, title, description, category, priority, status, current_scheduled_date, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(
      `title.ilike.%${pattern}%,description.ilike.%${pattern}%,category.ilike.%${pattern}%`
    )
    .order("current_scheduled_date", { ascending: false })
    .order("updated_at", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    tasksQuery = tasksQuery.eq("status", params.status);
  }
  if (params.dateFrom) {
    tasksQuery = tasksQuery.gte("current_scheduled_date", params.dateFrom);
  }
  if (params.dateTo) {
    tasksQuery = tasksQuery.lte("current_scheduled_date", params.dateTo);
  }

  let activitiesQuery = supabase
    .from("daily_activities")
    .select(
      "id, task_id, title, notes, activity_kind, scheduled_date, priority, status, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(`title.ilike.%${pattern}%,notes.ilike.%${pattern}%`)
    .order("scheduled_date", { ascending: false })
    .order("updated_at", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    activitiesQuery = activitiesQuery.eq("status", params.status);
  }
  if (params.dateFrom) {
    activitiesQuery = activitiesQuery.gte("scheduled_date", params.dateFrom);
  }
  if (params.dateTo) {
    activitiesQuery = activitiesQuery.lte("scheduled_date", params.dateTo);
  }

  const [tasksRes, activitiesRes] = await Promise.all([
    tasksQuery,
    activitiesQuery,
  ]);

  if (tasksRes.error) {
    throw new Error(`Tasks search failed: ${tasksRes.error.message}`);
  }
  if (activitiesRes.error) {
    throw new Error(`Activities search failed: ${activitiesRes.error.message}`);
  }

  const taskRows = (tasksRes.data ?? []) as TaskSearchRow[];
  const activityRows = (activitiesRes.data ?? []) as DailyActivitySearchRow[];

  const seenTaskIds = new Set(taskRows.map((t) => t.id));

  const statusToHubTab = (rawStatus: string) =>
    isValidTaskHubTab(rawStatus) ? rawStatus : "pending";

  const taskItems: SearchResultItem[] = taskRows.map((row) => ({
    id: row.id,
    module: "tasks",
    kind: "task",
    title: row.title,
    snippet: buildSearchSnippet([row.description, row.category], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.current_scheduled_date,
    updatedAt: row.updated_at,
    href: `/tasks?tab=${statusToHubTab(row.status)}&highlight=${row.id}`,
    meta: {
      category: row.category,
    },
  }));

  const uniqueActivityItems: SearchResultItem[] = activityRows
    .filter((row) => !row.task_id || !seenTaskIds.has(row.task_id))
    .map((row) => ({
      id: row.id,
      module: "tasks",
      kind: "daily_activity",
      title: row.title,
      snippet: buildSearchSnippet([row.notes], rawQuery),
      status: row.status,
      priority: row.priority,
      date: row.scheduled_date,
      updatedAt: row.updated_at,
      href: `/tasks?tab=${statusToHubTab(row.status)}&highlight=${row.id}`,
      meta: {
        activityKind: row.activity_kind,
      },
    }));

  const combined = [...taskItems, ...uniqueActivityItems].sort((a, b) =>
    (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt)
  );

  const tasksTotal = tasksRes.count ?? taskRows.length;
  const activitiesTotal = activitiesRes.count ?? activityRows.length;
  const hasMore =
    sliceOffset + taskRows.length < tasksTotal ||
    sliceOffset + activityRows.length < activitiesTotal;

  return {
    items: combined.slice(0, sliceLimit),
    count: Math.max(tasksTotal, combined.length),
    hasMore,
  };
}

async function searchEndNotesModule(
  userId: string,
  pattern: string,
  rawQuery: string,
  params: SearchFilterParams,
  sliceLimit: number,
  sliceOffset: number
): Promise<ModuleSearchSlice> {
  const supabase = await createClient();

  let query = supabase
    .from("daily_notes")
    .select(
      "id, local_date, title, slogan, overall_summary, accomplishments_note, pending_note, went_well_note, challenges_note, learning_note, unplanned_note, tomorrow_note, mood, day_rating, lifecycle_status, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(
      [
        `title.ilike.%${pattern}%`,
        `slogan.ilike.%${pattern}%`,
        `overall_summary.ilike.%${pattern}%`,
        `accomplishments_note.ilike.%${pattern}%`,
        `pending_note.ilike.%${pattern}%`,
        `went_well_note.ilike.%${pattern}%`,
        `challenges_note.ilike.%${pattern}%`,
        `learning_note.ilike.%${pattern}%`,
        `unplanned_note.ilike.%${pattern}%`,
        `tomorrow_note.ilike.%${pattern}%`,
      ].join(",")
    )
    .order("local_date", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    query = query.eq("lifecycle_status", params.status);
  }
  if (params.dateFrom) {
    query = query.gte("local_date", params.dateFrom);
  }
  if (params.dateTo) {
    query = query.lte("local_date", params.dateTo);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`END Notes search failed: ${error.message}`);
  }

  const rows = (data ?? []) as DailyNoteSearchRow[];
  const total = count ?? rows.length;

  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "end_notes",
    kind: "daily_note",
    title: row.title?.trim() || `END Note — ${row.local_date}`,
    snippet: buildSearchSnippet(
      [
        row.overall_summary,
        row.accomplishments_note,
        row.learning_note,
        row.went_well_note,
        row.challenges_note,
        row.pending_note,
        row.unplanned_note,
        row.tomorrow_note,
        row.slogan,
      ],
      rawQuery
    ),
    status: row.lifecycle_status,
    priority: null,
    date: row.local_date,
    updatedAt: row.updated_at,
    href: `/end-note?tab=eod&date=${row.local_date}`,
    meta: {
      mood: row.mood,
      dayRating: row.day_rating,
    },
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

async function searchLearningModule(
  userId: string,
  pattern: string,
  rawQuery: string,
  params: SearchFilterParams,
  sliceLimit: number,
  sliceOffset: number
): Promise<ModuleSearchSlice> {
  const supabase = await createClient();

  let itemsQuery = supabase
    .from("learning_items")
    .select(
      "id, title, description, personal_notes, priority, status, target_date, start_date, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(
      `title.ilike.%${pattern}%,description.ilike.%${pattern}%,personal_notes.ilike.%${pattern}%`
    )
    .order("updated_at", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    itemsQuery = itemsQuery.eq("status", params.status);
  }
  if (params.dateFrom) {
    itemsQuery = itemsQuery.gte("updated_at", `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    itemsQuery = itemsQuery.lte("updated_at", `${params.dateTo}T23:59:59.999Z`);
  }

  let journalQuery = params.status
    ? null
    : supabase
        .from("learning_journal_entries")
        .select(
          "id, learning_item_id, entry_date, title, content, what_learned, what_understood, difficulties, key_concepts, practical_experiments, questions, next_steps, updated_at",
          { count: "exact" }
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .or(
          [
            `title.ilike.%${pattern}%`,
            `content.ilike.%${pattern}%`,
            `what_learned.ilike.%${pattern}%`,
            `what_understood.ilike.%${pattern}%`,
            `difficulties.ilike.%${pattern}%`,
            `key_concepts.ilike.%${pattern}%`,
            `practical_experiments.ilike.%${pattern}%`,
            `questions.ilike.%${pattern}%`,
            `next_steps.ilike.%${pattern}%`,
          ].join(",")
        )
        .order("entry_date", { ascending: false })
        .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (journalQuery && params.dateFrom) {
    journalQuery = journalQuery.gte("entry_date", params.dateFrom);
  }
  if (journalQuery && params.dateTo) {
    journalQuery = journalQuery.lte("entry_date", params.dateTo);
  }

  let vaultQuery = params.status
    ? null
    : supabase
        .from("tool_vault_items")
        .select(
          "id, name, description, resource_kind, url, use_cases, discovered_from, try_status, updated_at",
          { count: "exact" }
        )
        .eq("user_id", userId)
        .is("archived_at", null)
        .or(
          [
            `name.ilike.%${pattern}%`,
            `description.ilike.%${pattern}%`,
            `use_cases.ilike.%${pattern}%`,
            `discovered_from.ilike.%${pattern}%`,
            `url.ilike.%${pattern}%`,
          ].join(",")
        )
        .order("updated_at", { ascending: false })
        .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (vaultQuery && params.dateFrom) {
    vaultQuery = vaultQuery.gte("updated_at", `${params.dateFrom}T00:00:00.000Z`);
  }
  if (vaultQuery && params.dateTo) {
    vaultQuery = vaultQuery.lte("updated_at", `${params.dateTo}T23:59:59.999Z`);
  }

  const [itemsRes, journalRes, vaultRes] = await Promise.all([
    itemsQuery,
    journalQuery ?? Promise.resolve({ data: [], count: 0, error: null }),
    vaultQuery ?? Promise.resolve({ data: [], count: 0, error: null }),
  ]);

  if (itemsRes.error) {
    throw new Error(`Learning search failed: ${itemsRes.error.message}`);
  }
  if (journalRes.error) {
    throw new Error(
      `Learning journal search failed: ${journalRes.error.message}`
    );
  }

  let vaultResults: SearchResultItem[] = [];
  let vaultTotal = 0;

  if (vaultRes.error && isMissingToolVaultTableError(vaultRes.error)) {
    const user = await getCurrentUser();
    const qLower = rawQuery.trim().toLowerCase();
    const matched = parseFallbackVaultItems(
      user?.user_metadata?.tool_vault_fallback,
      userId
    ).filter((item) =>
      `${item.name} ${item.description} ${item.useCases} ${item.discoveredFrom} ${item.url ?? ""} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(qLower)
    );
    vaultTotal = matched.length;
    vaultResults = matched
      .slice(sliceOffset, sliceOffset + sliceLimit)
      .map((item) => ({
        id: item.id,
        module: "learning",
        kind: "tool_vault_item",
        title: item.name,
        snippet: buildSearchSnippet(
          [item.description, item.useCases, item.url],
          rawQuery
        ),
        status: item.tryStatus,
        priority: null,
        date: item.updatedAt.slice(0, 10),
        updatedAt: item.updatedAt,
        href: `/learning?tab=vault&vault=${item.id}`,
      }));
  } else if (!vaultRes.error) {
    const vaultRows = (vaultRes.data ?? []) as ToolVaultSearchRow[];
    vaultTotal = vaultRes.count ?? vaultRows.length;
    vaultResults = vaultRows.map((row) => ({
      id: row.id,
      module: "learning",
      kind: "tool_vault_item",
      title: row.name,
      snippet: buildSearchSnippet(
        [row.description, row.use_cases, row.url],
        rawQuery
      ),
      status: row.try_status,
      priority: null,
      date: row.updated_at.slice(0, 10),
      updatedAt: row.updated_at,
      href: `/learning?tab=vault&vault=${row.id}`,
    }));
  }

  const itemRows = (itemsRes.data ?? []) as LearningItemSearchRow[];
  const journalRows = (journalRes.data ?? []) as LearningJournalSearchRow[];

  const learningResults: SearchResultItem[] = itemRows.map((row) => ({
    id: row.id,
    module: "learning",
    kind: "learning_item",
    title: row.title,
    snippet: buildSearchSnippet([row.description, row.personal_notes], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.target_date ?? row.start_date ?? row.updated_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/learning?item=${row.id}`,
  }));

  const journalResults: SearchResultItem[] = journalRows.map((row) => ({
    id: row.id,
    module: "learning",
    kind: "learning_journal_entry",
    title: row.title?.trim() || `Learning Journal — ${row.entry_date}`,
    snippet: buildSearchSnippet(
      [
        row.content,
        row.what_learned,
        row.what_understood,
        row.key_concepts,
        row.difficulties,
        row.practical_experiments,
        row.questions,
        row.next_steps,
      ],
      rawQuery
    ),
    status: null,
    priority: null,
    date: row.entry_date,
    updatedAt: row.updated_at,
    href: `/learning?item=${row.learning_item_id}`,
    meta: {
      learningItemId: row.learning_item_id,
    },
  }));

  const combined = [...learningResults, ...journalResults, ...vaultResults].sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt)
  );

  const itemsTotal = itemsRes.count ?? itemRows.length;
  const journalTotal = journalRes.count ?? journalRows.length;
  const total = itemsTotal + journalTotal + vaultTotal;
  const hasMore =
    sliceOffset + itemRows.length < itemsTotal ||
    sliceOffset + journalRows.length < journalTotal ||
    sliceOffset + vaultResults.length < vaultTotal;

  return {
    items: combined.slice(0, sliceLimit),
    count: total,
    hasMore,
  };
}

async function searchInboxModule(
  userId: string,
  pattern: string,
  rawQuery: string,
  params: SearchFilterParams,
  sliceLimit: number,
  sliceOffset: number
): Promise<ModuleSearchSlice> {
  const supabase = await createClient();

  let query = supabase
    .from("inbox_items")
    .select(
      "id, title, content, suggested_type, priority, external_url, status, created_at, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .or(
      `title.ilike.%${pattern}%,content.ilike.%${pattern}%,external_url.ilike.%${pattern}%`
    )
    .order("created_at", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    query = query.eq("status", params.status);
    if (params.status !== "archived") {
      query = query.is("archived_at", null);
    }
  } else {
    query = query.is("archived_at", null);
  }

  if (params.dateFrom) {
    query = query.gte("created_at", `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    query = query.lte("created_at", `${params.dateTo}T23:59:59.999Z`);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Inbox search failed: ${error.message}`);
  }

  const rows = (data ?? []) as InboxItemSearchRow[];
  const total = count ?? rows.length;

  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "inbox",
    kind: "inbox_item",
    title: row.title,
    snippet: buildSearchSnippet([row.content, row.external_url], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.created_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/inbox?item=${row.id}`,
    meta: {
      suggestedType: row.suggested_type,
    },
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

async function searchMilestonesModule(
  userId: string,
  pattern: string,
  rawQuery: string,
  params: SearchFilterParams,
  sliceLimit: number,
  sliceOffset: number
): Promise<ModuleSearchSlice> {
  const supabase = await createClient();

  let query = supabase
    .from("milestones")
    .select(
      "id, title, description, priority, status, target_date, progress_note, updated_at",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(
      `title.ilike.%${pattern}%,description.ilike.%${pattern}%,progress_note.ilike.%${pattern}%`
    )
    .order("updated_at", { ascending: false })
    .range(sliceOffset, sliceOffset + sliceLimit - 1);

  if (params.status) {
    query = query.eq("status", params.status);
  }
  if (params.dateFrom) {
    query = query.gte("target_date", params.dateFrom);
  }
  if (params.dateTo) {
    query = query.lte("target_date", params.dateTo);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Milestones search failed: ${error.message}`);
  }

  const rows = (data ?? []) as MilestoneSearchRow[];
  const total = count ?? rows.length;

  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "milestones",
    kind: "milestone",
    title: row.title,
    snippet: buildSearchSnippet([row.description, row.progress_note], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.target_date ?? row.updated_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/milestones?milestone=${row.id}`,
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

interface RpcTableSlice<T> {
  rows?: T[];
  count?: number;
}

interface SearchWorkspaceRpcPayload {
  tasks?: RpcTableSlice<TaskSearchRow>;
  daily_activities?: RpcTableSlice<DailyActivitySearchRow>;
  daily_notes?: RpcTableSlice<DailyNoteSearchRow>;
  learning_items?: RpcTableSlice<LearningItemSearchRow>;
  learning_journal_entries?: RpcTableSlice<LearningJournalSearchRow>;
  tool_vault_items?: RpcTableSlice<ToolVaultSearchRow>;
  inbox_items?: RpcTableSlice<InboxItemSearchRow>;
  milestones?: RpcTableSlice<MilestoneSearchRow>;
}

function buildTasksModuleSliceFromRows(
  taskRows: TaskSearchRow[],
  tasksTotal: number,
  activityRows: DailyActivitySearchRow[],
  activitiesTotal: number,
  rawQuery: string,
  sliceLimit: number,
  sliceOffset: number
): ModuleSearchSlice {
  const seenTaskIds = new Set(taskRows.map((t) => t.id));
  const statusToHubTab = (rawStatus: string) =>
    isValidTaskHubTab(rawStatus) ? rawStatus : "pending";

  const taskItems: SearchResultItem[] = taskRows.map((row) => ({
    id: row.id,
    module: "tasks",
    kind: "task",
    title: row.title,
    snippet: buildSearchSnippet([row.description, row.category], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.current_scheduled_date,
    updatedAt: row.updated_at,
    href: `/tasks?tab=${statusToHubTab(row.status)}&highlight=${row.id}`,
    meta: {
      category: row.category,
    },
  }));

  const uniqueActivityItems: SearchResultItem[] = activityRows
    .filter((row) => !row.task_id || !seenTaskIds.has(row.task_id))
    .map((row) => ({
      id: row.id,
      module: "tasks",
      kind: "daily_activity",
      title: row.title,
      snippet: buildSearchSnippet([row.notes], rawQuery),
      status: row.status,
      priority: row.priority,
      date: row.scheduled_date,
      updatedAt: row.updated_at,
      href: `/tasks?tab=${statusToHubTab(row.status)}&highlight=${row.id}`,
      meta: {
        activityKind: row.activity_kind,
      },
    }));

  const combined = [...taskItems, ...uniqueActivityItems].sort((a, b) =>
    (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt)
  );

  const hasMore =
    sliceOffset + taskRows.length < tasksTotal ||
    sliceOffset + activityRows.length < activitiesTotal;

  return {
    items: combined.slice(0, sliceLimit),
    count: Math.max(tasksTotal, combined.length),
    hasMore,
  };
}

function buildEndNotesModuleSliceFromRows(
  rows: DailyNoteSearchRow[],
  total: number,
  rawQuery: string,
  sliceOffset: number
): ModuleSearchSlice {
  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "end_notes",
    kind: "daily_note",
    title: row.title?.trim() || `END Note — ${row.local_date}`,
    snippet: buildSearchSnippet(
      [
        row.overall_summary,
        row.accomplishments_note,
        row.learning_note,
        row.went_well_note,
        row.challenges_note,
        row.pending_note,
        row.unplanned_note,
        row.tomorrow_note,
        row.slogan,
      ],
      rawQuery
    ),
    status: row.lifecycle_status,
    priority: null,
    date: row.local_date,
    updatedAt: row.updated_at,
    href: `/end-note?tab=eod&date=${row.local_date}`,
    meta: {
      mood: row.mood,
      dayRating: row.day_rating,
    },
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

function buildLearningModuleSliceFromRows(
  itemRows: LearningItemSearchRow[],
  itemsTotal: number,
  journalRows: LearningJournalSearchRow[],
  journalTotal: number,
  vaultRows: ToolVaultSearchRow[],
  vaultTotal: number,
  rawQuery: string,
  sliceLimit: number,
  sliceOffset: number
): ModuleSearchSlice {
  const learningResults: SearchResultItem[] = itemRows.map((row) => ({
    id: row.id,
    module: "learning",
    kind: "learning_item",
    title: row.title,
    snippet: buildSearchSnippet(
      [row.description, row.personal_notes],
      rawQuery
    ),
    status: row.status,
    priority: row.priority,
    date: row.target_date ?? row.start_date ?? row.updated_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/learning?item=${row.id}`,
  }));

  const journalResults: SearchResultItem[] = journalRows.map((row) => ({
    id: row.id,
    module: "learning",
    kind: "learning_journal_entry",
    title: row.title?.trim() || `Learning Journal — ${row.entry_date}`,
    snippet: buildSearchSnippet(
      [
        row.content,
        row.what_learned,
        row.what_understood,
        row.key_concepts,
        row.difficulties,
        row.practical_experiments,
        row.questions,
        row.next_steps,
      ],
      rawQuery
    ),
    status: null,
    priority: null,
    date: row.entry_date,
    updatedAt: row.updated_at,
    href: `/learning?item=${row.learning_item_id}`,
    meta: {
      learningItemId: row.learning_item_id,
    },
  }));

  const vaultResults: SearchResultItem[] = vaultRows.map((row) => ({
    id: row.id,
    module: "learning",
    kind: "tool_vault_item",
    title: row.name,
    snippet: buildSearchSnippet(
      [row.description, row.use_cases, row.url],
      rawQuery
    ),
    status: row.try_status,
    priority: null,
    date: row.updated_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/learning?tab=vault&vault=${row.id}`,
  }));

  const combined = [...learningResults, ...journalResults, ...vaultResults].sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt)
  );

  const total = itemsTotal + journalTotal + vaultTotal;
  const hasMore =
    sliceOffset + itemRows.length < itemsTotal ||
    sliceOffset + journalRows.length < journalTotal ||
    sliceOffset + vaultResults.length < vaultTotal;

  return {
    items: combined.slice(0, sliceLimit),
    count: total,
    hasMore,
  };
}

function buildInboxModuleSliceFromRows(
  rows: InboxItemSearchRow[],
  total: number,
  rawQuery: string,
  sliceOffset: number
): ModuleSearchSlice {
  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "inbox",
    kind: "inbox_item",
    title: row.title,
    snippet: buildSearchSnippet([row.content, row.external_url], rawQuery),
    status: row.status,
    priority: row.priority,
    date: row.created_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/inbox?item=${row.id}`,
    meta: {
      suggestedType: row.suggested_type,
    },
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

function buildMilestonesModuleSliceFromRows(
  rows: MilestoneSearchRow[],
  total: number,
  rawQuery: string,
  sliceOffset: number
): ModuleSearchSlice {
  const items: SearchResultItem[] = rows.map((row) => ({
    id: row.id,
    module: "milestones",
    kind: "milestone",
    title: row.title,
    snippet: buildSearchSnippet(
      [row.description, row.progress_note],
      rawQuery
    ),
    status: row.status,
    priority: row.priority,
    date: row.target_date ?? row.updated_at.slice(0, 10),
    updatedAt: row.updated_at,
    href: `/milestones?milestone=${row.id}`,
  }));

  return {
    items,
    count: total,
    hasMore: sliceOffset + rows.length < total,
  };
}

function assembleSearchResponse(
  params: SearchFilterParams,
  perModuleLimit: number,
  sliceOffset: number,
  slices: {
    tasks: ModuleSearchSlice;
    endNotes: ModuleSearchSlice;
    learning: ModuleSearchSlice;
    inbox: ModuleSearchSlice;
    milestones: ModuleSearchSlice;
  }
): SearchResponse {
  const { tasks, endNotes, learning, inbox, milestones } = slices;
  const moduleCounts: Record<SearchableModule, number> = {
    tasks: tasks.count,
    end_notes: endNotes.count,
    learning: learning.count,
    inbox: inbox.count,
    milestones: milestones.count,
  };

  const results: SearchResultItem[] = [
    ...tasks.items,
    ...endNotes.items,
    ...learning.items,
    ...inbox.items,
    ...milestones.items,
  ];

  const totalCount =
    moduleCounts.tasks +
    moduleCounts.end_notes +
    moduleCounts.learning +
    moduleCounts.inbox +
    moduleCounts.milestones;

  const hasMore =
    tasks.hasMore ||
    endNotes.hasMore ||
    learning.hasMore ||
    inbox.hasMore ||
    milestones.hasMore;

  return {
    query: params.query,
    module: params.module,
    results,
    totalCount,
    moduleCounts,
    hasMore,
    nextOffset: hasMore ? sliceOffset + perModuleLimit : null,
  };
}

/**
 * Executes a scoped, RLS-enforced server-side search across Personal Growth OS modules.
 * Prefers the single-round-trip `search_workspace_records` RPC (which matches the 8
 * `pg_trgm` GIN expression indexes in 1 DB call), falling back seamlessly to per-module
 * PostgREST `ILIKE` + `.range()` queries if migration 000017 is not yet applied.
 */
export async function searchWorkspace(
  userId: string,
  params: SearchFilterParams
): Promise<SearchResponse> {
  const pattern = sanitizeSearchQuery(params.query);
  if (!pattern || !isSupabaseConfigured()) {
    return {
      query: params.query,
      module: params.module,
      results: [],
      totalCount: 0,
      moduleCounts: { ...EMPTY_MODULE_COUNTS },
      hasMore: false,
      nextOffset: null,
    };
  }

  const isAll = params.module === "all";
  const perModuleLimit = isAll ? Math.min(params.limit, 6) : params.limit;
  const sliceOffset = params.offset;

  const shouldSearch = (mod: SearchableModule) =>
    isAll || params.module === mod;

  const emptySlice: ModuleSearchSlice = { items: [], count: 0, hasMore: false };

  const supabase = await createClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "search_workspace_records",
    {
      p_pattern: pattern,
      p_module: params.module,
      p_status: params.status ?? null,
      p_date_from: params.dateFrom ?? null,
      p_date_to: params.dateTo ?? null,
      p_slice_limit: perModuleLimit,
      p_slice_offset: sliceOffset,
    }
  );

  if (!rpcError && rpcData && typeof rpcData === "object") {
    const payload = rpcData as SearchWorkspaceRpcPayload;
    const taskRows = payload.tasks?.rows ?? [];
    const tasksCount = payload.tasks?.count ?? taskRows.length;
    const activityRows = payload.daily_activities?.rows ?? [];
    const activitiesCount = payload.daily_activities?.count ?? activityRows.length;

    const noteRows = payload.daily_notes?.rows ?? [];
    const notesCount = payload.daily_notes?.count ?? noteRows.length;

    const learningRows = payload.learning_items?.rows ?? [];
    const learningCount = payload.learning_items?.count ?? learningRows.length;
    const journalRows = payload.learning_journal_entries?.rows ?? [];
    const journalCount =
      payload.learning_journal_entries?.count ?? journalRows.length;
    const vaultRows = payload.tool_vault_items?.rows ?? [];
    const vaultCount = payload.tool_vault_items?.count ?? vaultRows.length;

    const inboxRows = payload.inbox_items?.rows ?? [];
    const inboxCount = payload.inbox_items?.count ?? inboxRows.length;

    const milestoneRows = payload.milestones?.rows ?? [];
    const milestonesCount = payload.milestones?.count ?? milestoneRows.length;

    return assembleSearchResponse(params, perModuleLimit, sliceOffset, {
      tasks: shouldSearch("tasks")
        ? buildTasksModuleSliceFromRows(
            taskRows,
            tasksCount,
            activityRows,
            activitiesCount,
            params.query,
            perModuleLimit,
            sliceOffset
          )
        : emptySlice,
      endNotes: shouldSearch("end_notes")
        ? buildEndNotesModuleSliceFromRows(
            noteRows,
            notesCount,
            params.query,
            sliceOffset
          )
        : emptySlice,
      learning: shouldSearch("learning")
        ? buildLearningModuleSliceFromRows(
            learningRows,
            learningCount,
            journalRows,
            journalCount,
            vaultRows,
            vaultCount,
            params.query,
            perModuleLimit,
            sliceOffset
          )
        : emptySlice,
      inbox: shouldSearch("inbox")
        ? buildInboxModuleSliceFromRows(
            inboxRows,
            inboxCount,
            params.query,
            sliceOffset
          )
        : emptySlice,
      milestones: shouldSearch("milestones")
        ? buildMilestonesModuleSliceFromRows(
            milestoneRows,
            milestonesCount,
            params.query,
            sliceOffset
          )
        : emptySlice,
    });
  }

  const [tasks, endNotes, learning, inbox, milestones] = await Promise.all([
    shouldSearch("tasks")
      ? searchTasksModule(
          userId,
          pattern,
          params.query,
          params,
          perModuleLimit,
          sliceOffset
        )
      : Promise.resolve(emptySlice),
    shouldSearch("end_notes")
      ? searchEndNotesModule(
          userId,
          pattern,
          params.query,
          params,
          perModuleLimit,
          sliceOffset
        )
      : Promise.resolve(emptySlice),
    shouldSearch("learning")
      ? searchLearningModule(
          userId,
          pattern,
          params.query,
          params,
          perModuleLimit,
          sliceOffset
        )
      : Promise.resolve(emptySlice),
    shouldSearch("inbox")
      ? searchInboxModule(
          userId,
          pattern,
          params.query,
          params,
          perModuleLimit,
          sliceOffset
        )
      : Promise.resolve(emptySlice),
    shouldSearch("milestones")
      ? searchMilestonesModule(
          userId,
          pattern,
          params.query,
          params,
          perModuleLimit,
          sliceOffset
        )
      : Promise.resolve(emptySlice),
  ]);

  return assembleSearchResponse(params, perModuleLimit, sliceOffset, {
    tasks,
    endNotes,
    learning,
    inbox,
    milestones,
  });
}
