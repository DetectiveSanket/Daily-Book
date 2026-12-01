import { format, parseISO } from "date-fns";
import { addDaysToIsoDate, getLocalDateInTimezone } from "@/lib/utils/date";
import type {
  CategoryRecord,
  DomainProgressStat,
  DomainRecord,
  LearningActivityEvent,
  LearningDashboardStats,
  LearningItemRecord,
  LearningJournalEntryRecord,
  LearningReferenceRecord,
  LearningStreakStats,
  LearningTrendPoint,
} from "@/types/learning";

export const STARTER_DOMAINS: Array<{
  name: string;
  description: string;
  categories: string[];
}> = [
  {
    name: "Software Engineering",
    description: "Core architecture, design patterns, testing, and system design.",
    categories: ["System Design", "Design Patterns", "Testing & Quality"],
  },
  {
    name: "Artificial Intelligence",
    description: "LLMs, RAG pipelines, agents, embeddings, and applied ML.",
    categories: ["LLMs & Prompting", "RAG & Vector Search", "AI Agents"],
  },
  {
    name: "Backend Development",
    description: "APIs, databases, distributed systems, and performance.",
    categories: ["Databases & SQL", "APIs & Auth", "Microservices"],
  },
  {
    name: "Frontend Development",
    description: "React, Next.js, TypeScript, accessibility, and UI craft.",
    categories: ["React & Next.js", "TypeScript", "UI/UX & CSS"],
  },
  {
    name: "Cloud & DevOps",
    description: "AWS, containers, CI/CD pipelines, and observability.",
    categories: ["AWS", "Docker & Kubernetes", "CI/CD"],
  },
  {
    name: "Communication",
    description: "Technical writing, speaking clearly, and structured thinking.",
    categories: ["Technical Writing", "Speaking & Presentations"],
  },
  {
    name: "Personal Development",
    description: "Focus habits, mental models, and deliberate practice.",
    categories: ["Mental Models", "Deep Work"],
  },
  {
    name: "UI/UX & Product Design",
    description: "Wireframing, design systems, usability, and visual craft.",
    categories: ["Wireframing & Flows", "Design Systems", "Figma & Prototyping"],
  },
  {
    name: "Security & Networking",
    description: "Authentication, row-level security, APIs, and networking.",
    categories: ["Authentication & RLS", "API Security", "Networking & DNS"],
  },
  {
    name: "Product & Project Learning",
    description: "Project-specific architecture, specs, and domain knowledge.",
    categories: ["Architecture Specs", "Domain Knowledge", "Case Studies"],
  },
];

export interface CategoryTreeNode {
  category: CategoryRecord;
  depth: number;
  children: CategoryTreeNode[];
}

export function buildCategoryTree(
  categories: CategoryRecord[],
  domainId?: string
): CategoryTreeNode[] {
  const filtered = domainId
    ? categories.filter((c) => c.domainId === domainId)
    : categories;

  const byParent = new Map<string | null, CategoryRecord[]>();
  for (const cat of filtered) {
    const key = cat.parentCategoryId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(cat);
    byParent.set(key, list);
  }

  for (const list of byParent.values()) {
    list.sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
    );
  }

  const visited = new Set<string>();

  function buildNodes(parentId: string | null, depth: number): CategoryTreeNode[] {
    const list = byParent.get(parentId) ?? [];
    return list
      .filter((cat) => !visited.has(cat.id))
      .map((cat) => {
        visited.add(cat.id);
        return {
          category: cat,
          depth,
          children: buildNodes(cat.id, depth + 1),
        };
      });
  }

  const roots = buildNodes(null, 0);

  // Include any orphaned categories whose parent is missing
  for (const cat of filtered) {
    if (!visited.has(cat.id)) {
      visited.add(cat.id);
      roots.push({
        category: cat,
        depth: 0,
        children: buildNodes(cat.id, 1),
      });
    }
  }

  return roots;
}

export function flattenCategoryTree(
  nodes: CategoryTreeNode[]
): Array<{ category: CategoryRecord; depth: number }> {
  const result: Array<{ category: CategoryRecord; depth: number }> = [];
  for (const node of nodes) {
    result.push({ category: node.category, depth: node.depth });
    result.push(...flattenCategoryTree(node.children));
  }
  return result;
}

export function getDescendantCategoryIds(
  categories: CategoryRecord[],
  rootCategoryId: string
): Set<string> {
  const result = new Set<string>([rootCategoryId]);
  let added = true;
  while (added) {
    added = false;
    for (const cat of categories) {
      if (
        cat.parentCategoryId &&
        result.has(cat.parentCategoryId) &&
        !result.has(cat.id)
      ) {
        result.add(cat.id);
        added = true;
      }
    }
  }
  return result;
}

export function getCategoryBreadcrumb(
  categories: CategoryRecord[],
  categoryId: string | null
): string[] {
  if (!categoryId) return [];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const chain: string[] = [];
  const seen = new Set<string>();
  let current = byId.get(categoryId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current.name);
    current = current.parentCategoryId
      ? byId.get(current.parentCategoryId)
      : undefined;
  }
  return chain;
}

export function computeLearningDashboardStats(
  items: LearningItemRecord[],
  journalEntries: LearningJournalEntryRecord[],
  references: LearningReferenceRecord[]
): LearningDashboardStats {
  const totalItems = items.length;
  const inProgressCount = items.filter((i) => i.status === "in_progress").length;
  const completedCount = items.filter((i) => i.status === "completed").length;
  const plannedCount = items.filter((i) => i.status === "pending").length;
  const onHoldCount = items.filter((i) => i.status === "on_hold").length;
  const recommendedCount = items.filter((i) => i.isRecommended).length;
  const completionRate =
    totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  return {
    totalItems,
    inProgressCount,
    completedCount,
    plannedCount,
    onHoldCount,
    recommendedCount,
    journalEntryCount: journalEntries.length,
    referenceCount: references.length,
    completionRate,
  };
}

export function computeDomainProgress(
  domains: DomainRecord[],
  items: LearningItemRecord[]
): DomainProgressStat[] {
  const stats: DomainProgressStat[] = domains.map((domain) => {
    const domainItems = items.filter((i) => i.domainId === domain.id);
    const total = domainItems.length;
    const completed = domainItems.filter((i) => i.status === "completed").length;
    const inProgress = domainItems.filter(
      (i) => i.status === "in_progress"
    ).length;
    const pending = domainItems.filter((i) => i.status === "pending").length;
    const onHold = domainItems.filter((i) => i.status === "on_hold").length;

    return {
      domainId: domain.id,
      domainName: domain.name,
      total,
      completed,
      inProgress,
      pending,
      onHold,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  const unassignedItems = items.filter((i) => !i.domainId);
  if (unassignedItems.length > 0) {
    const total = unassignedItems.length;
    const completed = unassignedItems.filter(
      (i) => i.status === "completed"
    ).length;
    stats.push({
      domainId: null,
      domainName: "Uncategorized",
      total,
      completed,
      inProgress: unassignedItems.filter((i) => i.status === "in_progress")
        .length,
      pending: unassignedItems.filter((i) => i.status === "pending").length,
      onHold: unassignedItems.filter((i) => i.status === "on_hold").length,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    });
  }

  return stats;
}

export function computeLearningStreak(
  journalEntries: LearningJournalEntryRecord[],
  items: LearningItemRecord[],
  todayDate: string,
  timezone: string
): LearningStreakStats {
  const activeDates = new Set<string>();

  for (const entry of journalEntries) {
    if (entry.entryDate) {
      activeDates.add(entry.entryDate);
    }
  }

  for (const item of items) {
    if (item.completedAt) {
      const completedDate = getLocalDateInTimezone(
        timezone,
        new Date(item.completedAt)
      );
      activeDates.add(completedDate);
    }
  }

  if (activeDates.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      activeDaysLast30: 0,
      lastActivityDate: null,
    };
  }

  const sortedDates = Array.from(activeDates).sort();
  const lastActivityDate = sortedDates[sortedDates.length - 1] ?? null;

  // Current streak: count backwards from todayDate (or yesterday if today has no activity yet)
  let currentStreak = 0;
  let cursor = activeDates.has(todayDate)
    ? todayDate
    : addDaysToIsoDate(todayDate, -1);

  if (activeDates.has(cursor)) {
    while (activeDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToIsoDate(cursor, -1);
    }
  }

  // Longest streak across all sorted dates
  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const date of sortedDates) {
    if (prevDate && addDaysToIsoDate(prevDate, 1) === date) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) {
      longestStreak = run;
    }
    prevDate = date;
  }

  // Active days in the last 30 days
  const thirtyDaysAgo = addDaysToIsoDate(todayDate, -29);
  const activeDaysLast30 = sortedDates.filter(
    (d) => d >= thirtyDaysAgo && d <= todayDate
  ).length;

  return {
    currentStreak,
    longestStreak,
    activeDaysLast30,
    lastActivityDate,
  };
}

export function buildRecentLearningActivity(
  items: LearningItemRecord[],
  journalEntries: LearningJournalEntryRecord[],
  references: LearningReferenceRecord[],
  domains: DomainRecord[],
  categories: CategoryRecord[],
  timezone: string,
  limit = 15
): LearningActivityEvent[] {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const domainById = new Map(domains.map((d) => [d.id, d.name]));
  const events: LearningActivityEvent[] = [];

  const getCatPath = (categoryId: string | null) => {
    const chain = getCategoryBreadcrumb(categories, categoryId);
    return chain.length > 0 ? chain.join(" / ") : null;
  };

  for (const entry of journalEntries) {
    const item = itemById.get(entry.learningItemId);
    if (!item) continue;
    events.push({
      id: `journal-${entry.id}`,
      type: "journal_entry",
      learningItemId: item.id,
      learningItemTitle: item.title,
      domainName: item.domainId ? domainById.get(item.domainId) ?? null : null,
      categoryPath: getCatPath(item.categoryId),
      summary:
        entry.title ||
        entry.whatLearned ||
        entry.content.slice(0, 90) ||
        "Added a learning journal entry",
      activityDate: entry.entryDate,
      timestamp: entry.updatedAt || entry.createdAt,
    });
  }

  for (const ref of references) {
    const item = itemById.get(ref.learningItemId);
    if (!item) continue;
    events.push({
      id: `ref-${ref.id}`,
      type: "reference_added",
      learningItemId: item.id,
      learningItemTitle: item.title,
      domainName: item.domainId ? domainById.get(item.domainId) ?? null : null,
      categoryPath: getCatPath(item.categoryId),
      summary: `Saved ${ref.referenceType}: ${ref.title}`,
      activityDate: getLocalDateInTimezone(timezone, new Date(ref.createdAt)),
      timestamp: ref.createdAt,
    });
  }

  for (const item of items) {
    if (item.status === "completed" && item.completedAt) {
      events.push({
        id: `completed-${item.id}`,
        type: "item_completed",
        learningItemId: item.id,
        learningItemTitle: item.title,
        domainName: item.domainId ? domainById.get(item.domainId) ?? null : null,
        categoryPath: getCatPath(item.categoryId),
        summary: item.description || "Completed learning topic",
        activityDate: getLocalDateInTimezone(
          timezone,
          new Date(item.completedAt)
        ),
        timestamp: item.completedAt,
      });
    } else if (item.status === "in_progress") {
      events.push({
        id: `started-${item.id}`,
        type: "item_started",
        learningItemId: item.id,
        learningItemTitle: item.title,
        domainName: item.domainId ? domainById.get(item.domainId) ?? null : null,
        categoryPath: getCatPath(item.categoryId),
        summary: item.description || "Currently learning",
        activityDate:
          item.startDate ??
          getLocalDateInTimezone(timezone, new Date(item.updatedAt)),
        timestamp: item.updatedAt,
      });
    } else {
      events.push({
        id: `created-${item.id}`,
        type: "item_created",
        learningItemId: item.id,
        learningItemTitle: item.title,
        domainName: item.domainId ? domainById.get(item.domainId) ?? null : null,
        categoryPath: getCatPath(item.categoryId),
        summary: item.description || "Added to learning backlog",
        activityDate: getLocalDateInTimezone(timezone, new Date(item.createdAt)),
        timestamp: item.createdAt,
      });
    }
  }

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return events.slice(0, limit);
}

const JOURNAL_SECTION_LABELS: Array<{
  key:
    | "whatLearned"
    | "whatUnderstood"
    | "difficulties"
    | "keyConcepts"
    | "practicalExperiments"
    | "questions"
    | "nextSteps";
  label: string;
}> = [
  { key: "whatLearned", label: "What I learned today" },
  { key: "whatUnderstood", label: "What I understood" },
  { key: "difficulties", label: "What I found difficult" },
  { key: "keyConcepts", label: "Important concepts" },
  { key: "practicalExperiments", label: "Practical implementation / experiments" },
  { key: "questions", label: "Questions I still have" },
  { key: "nextSteps", label: "Next steps" },
];

export function composeJournalContent(fields: {
  content?: string;
  whatLearned?: string;
  whatUnderstood?: string;
  difficulties?: string;
  keyConcepts?: string;
  practicalExperiments?: string;
  questions?: string;
  nextSteps?: string;
}): string {
  const parts: string[] = [];
  for (const { key, label } of JOURNAL_SECTION_LABELS) {
    const val = fields[key]?.trim();
    if (val) {
      parts.push(`## ${label}\n${val}`);
    }
  }
  if (parts.length > 0) {
    return parts.join("\n\n");
  }
  return fields.content?.trim() || "Learning note";
}

export function buildLearningTrendSeries(
  items: LearningItemRecord[],
  todayDate: string,
  timezone: string,
  days = 14
): LearningTrendPoint[] {
  const buckets = new Map<string, LearningTrendPoint>();

  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDaysToIsoDate(todayDate, -i);
    let label = date.slice(5);
    try {
      label = format(parseISO(date), "MMM d");
    } catch {
      // keep fallback
    }
    buckets.set(date, {
      date,
      label,
      all: 0,
      in_progress: 0,
      completed: 0,
      pending: 0,
    });
  }

  for (const item of items) {
    const createdDate = getLocalDateInTimezone(
      timezone,
      new Date(item.createdAt)
    );
    const activeDate =
      item.status === "completed"
        ? item.completedAt
          ? getLocalDateInTimezone(timezone, new Date(item.completedAt))
          : getLocalDateInTimezone(timezone, new Date(item.updatedAt))
        : item.status === "in_progress"
          ? item.startDate || createdDate
          : createdDate;

    const allBucket = buckets.get(createdDate);
    if (allBucket) {
      allBucket.all += 1;
    }

    const statusBucket = buckets.get(activeDate);
    if (statusBucket) {
      if (item.status === "in_progress") statusBucket.in_progress += 1;
      else if (item.status === "completed") statusBucket.completed += 1;
      else if (item.status === "pending") statusBucket.pending += 1;
    }
  }

  return Array.from(buckets.values());
}
