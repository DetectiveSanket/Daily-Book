import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  makeBucketPathKey,
  resolvePrivateStorageSignedUrls,
} from "@/lib/supabase/storage-urls";
import type {
  InboxAttachment,
  InboxConvertedRecordType,
  InboxDomainOption,
  InboxDashboardSeed,
  InboxItemPriority,
  InboxItemRecord,
  InboxItemStatus,
  InboxItemType,
  InboxSummarySeed,
} from "@/types/inbox";

export const PRIVATE_INBOX_BUCKET = "personal-growth-private";

export function mapInboxItemRow(
  row: Record<string, unknown>,
  attachments: InboxAttachment[] = []
): InboxItemRecord {
  const rawType = (row.suggested_type as string) ?? "note";
  const suggestedType: InboxItemType =
    rawType === "task" ||
    rawType === "idea" ||
    rawType === "learning" ||
    rawType === "link" ||
    rawType === "note" ||
    rawType === "reminder"
      ? rawType
      : "note";

  const rawPriority = row.priority as string | null | undefined;
  const priority: InboxItemPriority | null =
    rawPriority === "low" || rawPriority === "medium" || rawPriority === "high"
      ? rawPriority
      : null;

  const rawStatus = (row.status as string) ?? "new";
  const status: InboxItemStatus =
    rawStatus === "new" || rawStatus === "processed" || rawStatus === "archived"
      ? rawStatus
      : "new";

  const rawConverted = row.converted_record_type as string | null | undefined;
  const convertedRecordType: InboxConvertedRecordType | null =
    rawConverted === "task" ||
    rawConverted === "learning_item" ||
    rawConverted === "daily_activity" ||
    rawConverted === "daily_note" ||
    rawConverted === "milestone"
      ? rawConverted
      : null;

  return {
    id: row.id as string,
    title: row.title as string,
    content: (row.content as string | null) ?? "",
    suggestedType,
    priority,
    externalUrl: (row.external_url as string | null) ?? null,
    status,
    convertedRecordType,
    convertedRecordId: (row.converted_record_id as string | null) ?? null,
    processedAt: (row.processed_at as string | null) ?? null,
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    attachments,
  };
}

async function fetchAttachmentsForInboxItems(
  userId: string,
  itemIds: string[]
): Promise<Map<string, InboxAttachment[]>> {
  const byItemId = new Map<string, InboxAttachment[]>();
  if (itemIds.length === 0) return byItemId;

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("attachments")
    .select(
      "id, owner_record_id, storage_bucket, storage_path, file_name, mime_type, size_bytes, created_at"
    )
    .eq("user_id", userId)
    .eq("owner_record_type", "inbox_item")
    .in("owner_record_id", itemIds)
    .is("archived_at", null)
    .order("created_at", { ascending: true });

  if (error || !rows || rows.length === 0) {
    return byItemId;
  }

  const signedUrls = await resolvePrivateStorageSignedUrls(
    rows.map((row) => ({
      bucket: (row.storage_bucket as string) || PRIVATE_INBOX_BUCKET,
      path: row.storage_path as string,
    })),
    userId
  );

  for (const row of rows) {
    const bucket = (row.storage_bucket as string) || PRIVATE_INBOX_BUCKET;
    const storagePath = row.storage_path as string;

    const attachment: InboxAttachment = {
      id: row.id as string,
      ownerRecordType: "inbox_item",
      ownerRecordId: row.owner_record_id as string,
      fileName: row.file_name as string,
      mimeType: row.mime_type as string,
      sizeBytes: Number(row.size_bytes),
      storagePath,
      signedUrl: signedUrls.get(makeBucketPathKey(bucket, storagePath)) ?? null,
      createdAt: row.created_at as string,
    };

    const existing = byItemId.get(attachment.ownerRecordId) ?? [];
    existing.push(attachment);
    byItemId.set(attachment.ownerRecordId, existing);
  }

  return byItemId;
}

export async function getInboxDashboardSeed(
  userId: string,
  todayDate: string
): Promise<InboxDashboardSeed> {
  if (!isSupabaseConfigured()) {
    return {
      items: [],
      domains: [],
      persistenceReady: false,
      todayDate,
    };
  }

  const supabase = await createClient();

  const [itemsRes, domainsRes] = await Promise.all([
    supabase
      .from("inbox_items")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("domains")
      .select("id, name")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (itemsRes.error) {
    return {
      items: [],
      domains: [],
      persistenceReady: false,
      todayDate,
    };
  }

  const rows = (itemsRes.data ?? []) as Array<Record<string, unknown>>;
  const itemIds = rows.map((r) => r.id as string);
  const attachmentsMap = await fetchAttachmentsForInboxItems(userId, itemIds);

  const items = rows.map((row) =>
    mapInboxItemRow(row, attachmentsMap.get(row.id as string) ?? [])
  );

  const domains: InboxDomainOption[] = (
    (domainsRes.data ?? []) as Array<{ id: string; name: string }>
  ).map((d) => ({
    id: d.id,
    name: d.name,
  }));

  return {
    items,
    domains,
    persistenceReady: true,
    todayDate,
  };
}

export const getHomeInboxSummary = cache(
  async (userId: string): Promise<InboxSummarySeed> => {
    if (!isSupabaseConfigured()) {
      return {
        unprocessedCount: 0,
        recentItems: [],
      };
    }

    const supabase = await createClient();

    const { data, count, error } = await supabase
      .from("inbox_items")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .eq("status", "new")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(4);

    if (error) {
      return {
        unprocessedCount: 0,
        recentItems: [],
      };
    }

    const recentRows = (data ?? []) as Array<Record<string, unknown>>;
    return {
      unprocessedCount: count ?? recentRows.length,
      recentItems: recentRows.map((row) => mapInboxItemRow(row)),
    };
  }
);
