import { isSupabaseConfigured } from "@/lib/env";
import { mapCategoryRow, mapDomainRow, mapLearningItemRow } from "@/lib/services/learning.service";
import { createClient } from "@/lib/supabase/server";
import type { ActivityPriority, ActivityStatus } from "@/types/end-note";
import type {
  LearningItemRecord,
  LearningPriority,
  LearningStatus,
} from "@/types/learning";
import type {
  MilestoneLinkedLearningItem,
  MilestoneLinkedTask,
  MilestonePriority,
  MilestoneRecord,
  MilestoneStatus,
  MilestoneTaskOption,
  MilestoneWorkspaceSeed,
} from "@/types/milestones";

export interface MilestoneRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  priority: MilestonePriority;
  status: MilestoneStatus;
  domain_id?: string | null;
  category_id?: string | null;
  start_date: string | null;
  target_date: string | null;
  completed_at: string | null;
  progress_note: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MilestoneTaskLinkRow {
  id: string;
  milestone_id: string;
  task_id: string;
  created_at: string;
}

interface MilestoneLearningLinkRow {
  id: string;
  milestone_id: string;
  learning_item_id: string;
  created_at: string;
}

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  source: string;
  original_scheduled_date: string;
  current_scheduled_date: string;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

interface LearningRow {
  id: string;
  user_id: string;
  domain_id: string | null;
  category_id: string | null;
  title: string;
  description: string | null;
  personal_notes?: string | null;
  priority: LearningPriority;
  status: LearningStatus;
  is_recommended: boolean;
  start_date?: string | null;
  target_date: string | null;
  completed_at: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export function mapMilestoneRow(row: MilestoneRow): MilestoneRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description ?? "",
    priority: row.priority ?? "medium",
    status: row.status ?? "not_started",
    domainId: row.domain_id ?? null,
    categoryId: row.category_id ?? null,
    startDate: row.start_date ?? null,
    targetDate: row.target_date ?? null,
    completedAt: row.completed_at ?? null,
    progressNote: row.progress_note ?? "",
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTaskRowToOption(row: TaskRow): MilestoneTaskOption {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    category: row.category ?? null,
    priority: row.priority ?? "medium",
    status: row.status ?? "pending",
    source: row.source ?? "manual",
    originalScheduledDate: row.original_scheduled_date,
    currentScheduledDate: row.current_scheduled_date,
    completedAt: row.completed_at ?? null,
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getMilestonesWorkspaceSeed(
  userId: string,
  todayDate: string,
  timezone: string
): Promise<MilestoneWorkspaceSeed> {
  if (!isSupabaseConfigured()) {
    return {
      todayDate,
      timezone,
      milestones: [],
      archivedMilestones: [],
      linkedTasks: [],
      linkedLearningItems: [],
      availableTasks: [],
      availableLearningItems: [],
      domains: [],
      categories: [],
    };
  }

  const supabase = await createClient();

  const [
    milestonesRes,
    taskLinksRes,
    learningLinksRes,
    tasksRes,
    learningItemsRes,
    domainsRes,
    categoriesRes,
  ] = await Promise.all([
    supabase
      .from("milestones")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("milestone_tasks")
      .select("id, milestone_id, task_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("milestone_learning_items")
      .select("id, milestone_id, learning_item_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select(
        "id, title, description, category, priority, status, source, original_scheduled_date, current_scheduled_date, completed_at, archived_at, created_at, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("current_scheduled_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("learning_items")
      .select("*")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("updated_at", { ascending: false }),
    supabase
      .from("domains")
      .select("id, user_id, name, description, sort_order, created_at, updated_at")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select(
        "id, user_id, domain_id, parent_category_id, name, description, sort_order, created_at, updated_at"
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (milestonesRes.error) {
    console.error(
      "[milestones.service] Failed to load milestones:",
      milestonesRes.error.message
    );
  }
  if (taskLinksRes.error) {
    console.error(
      "[milestones.service] Failed to load milestone_tasks:",
      taskLinksRes.error.message
    );
  }
  if (learningLinksRes.error) {
    console.error(
      "[milestones.service] Failed to load milestone_learning_items:",
      learningLinksRes.error.message
    );
  }

  const allMilestones = ((milestonesRes.data ?? []) as MilestoneRow[]).map(
    mapMilestoneRow
  );
  const milestones = allMilestones.filter((m) => !m.archivedAt);
  const archivedMilestones = allMilestones.filter((m) => Boolean(m.archivedAt));

  const availableTasks = ((tasksRes.data ?? []) as TaskRow[]).map(
    mapTaskRowToOption
  );
  const taskById = new Map(availableTasks.map((t) => [t.id, t]));

  const availableLearningItems: LearningItemRecord[] = (
    (learningItemsRes.data ?? []) as LearningRow[]
  ).map(mapLearningItemRow);
  const learningById = new Map(availableLearningItems.map((l) => [l.id, l]));

  const linkedTasks: MilestoneLinkedTask[] = [];
  for (const link of (taskLinksRes.data ?? []) as MilestoneTaskLinkRow[]) {
    const task = taskById.get(link.task_id);
    if (!task) continue;
    linkedTasks.push({
      ...task,
      linkId: link.id,
      milestoneId: link.milestone_id,
      linkedAt: link.created_at,
    });
  }

  const linkedLearningItems: MilestoneLinkedLearningItem[] = [];
  for (const link of (learningLinksRes.data ??
    []) as MilestoneLearningLinkRow[]) {
    const item = learningById.get(link.learning_item_id);
    if (!item) continue;
    linkedLearningItems.push({
      linkId: link.id,
      milestoneId: link.milestone_id,
      learningItemId: item.id,
      linkedAt: link.created_at,
      id: item.id,
      title: item.title,
      description: item.description,
      domainId: item.domainId,
      categoryId: item.categoryId,
      priority: item.priority,
      status: item.status,
      startDate: item.startDate,
      targetDate: item.targetDate,
      completedAt: item.completedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  const domains = ((domainsRes.data ?? []) as Parameters<typeof mapDomainRow>[0][]).map(
    mapDomainRow
  );
  const categories = (
    (categoriesRes.data ?? []) as Parameters<typeof mapCategoryRow>[0][]
  ).map(mapCategoryRow);

  return {
    todayDate,
    timezone,
    milestones,
    archivedMilestones,
    linkedTasks,
    linkedLearningItems,
    availableTasks,
    availableLearningItems,
    domains,
    categories,
  };
}
