import { isSupabaseConfigured } from "@/lib/env";
import { getToolVaultSeedForUser } from "@/lib/services/tool-vault.service";
import { createClient } from "@/lib/supabase/server";
import {
  buildRecentLearningActivity,
  computeDomainProgress,
  computeLearningDashboardStats,
  computeLearningStreak,
  STARTER_DOMAINS,
} from "@/lib/utils/learning-metrics";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningJournalEntryRecord,
  LearningPriority,
  LearningReferenceRecord,
  LearningReferenceType,
  LearningStatus,
  LearningWorkspaceSeed,
} from "@/types/learning";

interface DomainRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  user_id: string;
  domain_id: string;
  parent_category_id: string | null;
  name: string;
  description?: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface LearningItemRow {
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
  created_at: string;
  updated_at: string;
}

interface LearningJournalEntryRow {
  id: string;
  user_id: string;
  learning_item_id: string;
  entry_date: string;
  title: string | null;
  content: string;
  what_learned?: string | null;
  what_understood?: string | null;
  difficulties?: string | null;
  key_concepts?: string | null;
  practical_experiments?: string | null;
  questions?: string | null;
  next_steps?: string | null;
  created_at: string;
  updated_at: string;
}

interface LearningReferenceRow {
  id: string;
  user_id: string;
  learning_item_id: string;
  title: string;
  url: string;
  reference_type: LearningReferenceType;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function parseJournalSectionsFromContent(content: string): {
  whatLearned: string;
  whatUnderstood: string;
  difficulties: string;
  keyConcepts: string;
  practicalExperiments: string;
  questions: string;
  nextSteps: string;
} {
  const result = {
    whatLearned: "",
    whatUnderstood: "",
    difficulties: "",
    keyConcepts: "",
    practicalExperiments: "",
    questions: "",
    nextSteps: "",
  };

  if (!content.includes("## ")) {
    result.whatLearned = content;
    return result;
  }

  const headingMap: Record<string, keyof typeof result> = {
    "what i learned today": "whatLearned",
    "what i understood": "whatUnderstood",
    "what i found difficult": "difficulties",
    "important concepts": "keyConcepts",
    "practical implementation / experiments": "practicalExperiments",
    "questions i still have": "questions",
    "next steps": "nextSteps",
  };

  const sections = content.split(/^## /m);
  let matchedAny = false;
  for (const sec of sections) {
    const trimmed = sec.trim();
    if (!trimmed) continue;
    const newlineIdx = trimmed.indexOf("\n");
    if (newlineIdx === -1) continue;
    const heading = trimmed.slice(0, newlineIdx).trim().toLowerCase();
    const body = trimmed.slice(newlineIdx + 1).trim();
    const key = headingMap[heading];
    if (key) {
      result[key] = body;
      matchedAny = true;
    }
  }

  if (!matchedAny) {
    result.whatLearned = content;
  }

  return result;
}

export function mapDomainRow(row: DomainRow): DomainRecord {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description ?? "",
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCategoryRow(row: CategoryRow): CategoryRecord {
  return {
    id: row.id,
    userId: row.user_id,
    domainId: row.domain_id,
    parentCategoryId: row.parent_category_id ?? null,
    name: row.name,
    description: row.description ?? "",
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLearningItemRow(row: LearningItemRow): LearningItemRecord {
  return {
    id: row.id,
    userId: row.user_id,
    domainId: row.domain_id ?? null,
    categoryId: row.category_id ?? null,
    title: row.title,
    description: row.description ?? "",
    personalNotes: row.personal_notes ?? "",
    priority: row.priority ?? "medium",
    status: row.status ?? "pending",
    isRecommended: Boolean(row.is_recommended),
    startDate: row.start_date ?? null,
    targetDate: row.target_date ?? null,
    completedAt: row.completed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapJournalEntryRow(
  row: LearningJournalEntryRow
): LearningJournalEntryRecord {
  const hasDedicatedColumns = Boolean(
    row.what_learned ||
      row.what_understood ||
      row.difficulties ||
      row.key_concepts ||
      row.practical_experiments ||
      row.questions ||
      row.next_steps
  );

  const parsed = hasDedicatedColumns
    ? null
    : parseJournalSectionsFromContent(row.content ?? "");

  return {
    id: row.id,
    userId: row.user_id,
    learningItemId: row.learning_item_id,
    entryDate: row.entry_date,
    title: row.title ?? "",
    content: row.content ?? "",
    whatLearned: row.what_learned ?? parsed?.whatLearned ?? "",
    whatUnderstood: row.what_understood ?? parsed?.whatUnderstood ?? "",
    difficulties: row.difficulties ?? parsed?.difficulties ?? "",
    keyConcepts: row.key_concepts ?? parsed?.keyConcepts ?? "",
    practicalExperiments:
      row.practical_experiments ?? parsed?.practicalExperiments ?? "",
    questions: row.questions ?? parsed?.questions ?? "",
    nextSteps: row.next_steps ?? parsed?.nextSteps ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapReferenceRow(
  row: LearningReferenceRow
): LearningReferenceRecord {
  return {
    id: row.id,
    userId: row.user_id,
    learningItemId: row.learning_item_id,
    title: row.title,
    url: row.url,
    referenceType: row.reference_type ?? "article",
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getLearningWorkspaceSeed(
  userId: string,
  todayDate: string,
  timezone: string
): Promise<LearningWorkspaceSeed> {
  if (!isSupabaseConfigured()) {
    const demoVault = await getToolVaultSeedForUser(userId);
    return {
      todayDate,
      timezone,
      domains: [],
      categories: [],
      items: [],
      journalEntries: [],
      references: [],
      stats: computeLearningDashboardStats([], [], []),
      domainProgress: [],
      streak: computeLearningStreak([], [], todayDate, timezone),
      recentActivity: [],
      toolVaultItems: demoVault.items,
      toolVaultStorageMode: demoVault.storageMode,
    };
  }

  const supabase = await createClient();

  const [domainsRes, categoriesRes, itemsRes, journalRes, refsRes, vaultSeed] =
    await Promise.all([
      supabase
        .from("domains")
        .select("*")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("learning_items")
        .select("*")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("updated_at", { ascending: false }),
      supabase
        .from("learning_journal_entries")
        .select("*")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("learning_references")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      getToolVaultSeedForUser(userId),
    ]);

  if (domainsRes.error) {
    console.error("[learning.service] Failed to load domains:", domainsRes.error.message);
  }
  if (categoriesRes.error) {
    console.error("[learning.service] Failed to load categories:", categoriesRes.error.message);
  }
  if (itemsRes.error) {
    console.error("[learning.service] Failed to load learning_items:", itemsRes.error.message);
  }

  let domains = ((domainsRes.data ?? []) as DomainRow[]).map(mapDomainRow);
  let categories = ((categoriesRes.data ?? []) as CategoryRow[]).map(
    mapCategoryRow
  );
  const items = ((itemsRes.data ?? []) as LearningItemRow[]).map(
    mapLearningItemRow
  );

  // Auto-seed starter domains & categories on a brand-new learning workspace
  if (
    !domainsRes.error &&
    domains.length === 0 &&
    categories.length === 0 &&
    items.length === 0
  ) {
    const seededDomains: DomainRecord[] = [];
    const seededCategories: CategoryRecord[] = [];

    for (let i = 0; i < STARTER_DOMAINS.length; i += 1) {
      const starter = STARTER_DOMAINS[i];
      const { data: domData, error: domInsertError } = await supabase
        .from("domains")
        .insert({
          user_id: userId,
          name: starter.name,
          description: starter.description,
          sort_order: i,
        })
        .select("*")
        .single();

      if (domInsertError || !domData) {
        if (domInsertError) {
          console.error(
            "[learning.service] Auto-seed domain error:",
            domInsertError.message
          );
        }
        continue;
      }
      const mappedDomain = mapDomainRow(domData as DomainRow);
      seededDomains.push(mappedDomain);

      for (let j = 0; j < starter.categories.length; j += 1) {
        const { data: catData } = await supabase
          .from("categories")
          .insert({
            user_id: userId,
            domain_id: mappedDomain.id,
            name: starter.categories[j],
            sort_order: j,
          })
          .select("*")
          .single();
        if (catData) {
          seededCategories.push(mapCategoryRow(catData as CategoryRow));
        }
      }
    }

    if (seededDomains.length > 0) {
      domains = seededDomains;
      categories = seededCategories;
    }
  }
  const journalEntries = (
    (journalRes.data ?? []) as LearningJournalEntryRow[]
  ).map(mapJournalEntryRow);
  const references = ((refsRes.data ?? []) as LearningReferenceRow[]).map(
    mapReferenceRow
  );

  const stats = computeLearningDashboardStats(
    items,
    journalEntries,
    references
  );
  const domainProgress = computeDomainProgress(domains, items);
  const streak = computeLearningStreak(
    journalEntries,
    items,
    todayDate,
    timezone
  );
  const recentActivity = buildRecentLearningActivity(
    items,
    journalEntries,
    references,
    domains,
    categories,
    timezone
  );

  return {
    todayDate,
    timezone,
    domains,
    categories,
    items,
    journalEntries,
    references,
    stats,
    domainProgress,
    streak,
    recentActivity,
    toolVaultItems: vaultSeed.items,
    toolVaultStorageMode: vaultSeed.storageMode,
  };
}
