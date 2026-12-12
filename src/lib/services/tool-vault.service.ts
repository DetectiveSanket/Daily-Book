import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  ToolVaultItemRecord,
  ToolVaultKind,
  ToolVaultPricing,
  ToolVaultTryStatus,
} from "@/types/tool-vault";

export interface ToolVaultRow {
  id: string;
  user_id: string;
  domain_id: string | null;
  category_id: string | null;
  name: string;
  description: string;
  resource_kind: ToolVaultKind;
  url: string | null;
  use_cases: string | null;
  discovered_from: string | null;
  pricing: ToolVaultPricing | null;
  tags: string[] | null;
  try_status: ToolVaultTryStatus;
  is_favorite: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export function isMissingToolVaultTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

export function mapToolVaultRow(row: ToolVaultRow): ToolVaultItemRecord {
  return {
    id: row.id,
    userId: row.user_id,
    domainId: row.domain_id ?? null,
    categoryId: row.category_id ?? null,
    name: row.name,
    description: row.description,
    resourceKind: row.resource_kind ?? "tool",
    url: row.url ?? null,
    useCases: row.use_cases ?? "",
    discoveredFrom: row.discovered_from ?? "",
    pricing: row.pricing ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    tryStatus: row.try_status ?? "saved",
    isFavorite: Boolean(row.is_favorite),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function parseFallbackVaultItems(
  rawMeta: unknown,
  userId: string
): ToolVaultItemRecord[] {
  if (!Array.isArray(rawMeta)) return [];
  const items: ToolVaultItemRecord[] = [];
  for (const entry of rawMeta) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec.id !== "string" || typeof rec.name !== "string") continue;
    items.push({
      id: rec.id,
      userId,
      domainId: typeof rec.domainId === "string" ? rec.domainId : null,
      categoryId: typeof rec.categoryId === "string" ? rec.categoryId : null,
      name: rec.name,
      description: typeof rec.description === "string" ? rec.description : "",
      resourceKind:
        typeof rec.resourceKind === "string"
          ? (rec.resourceKind as ToolVaultKind)
          : "tool",
      url: typeof rec.url === "string" ? rec.url : null,
      useCases: typeof rec.useCases === "string" ? rec.useCases : "",
      discoveredFrom:
        typeof rec.discoveredFrom === "string" ? rec.discoveredFrom : "",
      pricing:
        typeof rec.pricing === "string"
          ? (rec.pricing as ToolVaultPricing)
          : null,
      tags: Array.isArray(rec.tags)
        ? rec.tags.filter((t): t is string => typeof t === "string")
        : [],
      tryStatus:
        typeof rec.tryStatus === "string"
          ? (rec.tryStatus as ToolVaultTryStatus)
          : "saved",
      isFavorite: Boolean(rec.isFavorite),
      createdAt:
        typeof rec.createdAt === "string"
          ? rec.createdAt
          : new Date().toISOString(),
      updatedAt:
        typeof rec.updatedAt === "string"
          ? rec.updatedAt
          : new Date().toISOString(),
    });
  }
  return items;
}

export async function getToolVaultSeedForUser(userId: string): Promise<{
  items: ToolVaultItemRecord[];
  storageMode: "table" | "metadata_fallback" | "demo";
}> {
  if (!isSupabaseConfigured()) {
    return {
      storageMode: "demo",
      items: [
        {
          id: "demo-vault-1",
          userId,
          domainId: null,
          categoryId: null,
          name: "Omniwise",
          description:
            "Open-source GitHub repository that helps clone and synthesize natural voices.",
          resourceKind: "github_repo",
          url: "https://github.com",
          useCases: "Voiceover prototyping, multilingual audio demos, TTS experiments.",
          discoveredFrom: "GitHub Trending",
          pricing: "open_source",
          tags: ["voice-ai", "tts", "open-source"],
          tryStatus: "saved",
          isFavorite: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tool_vault_items")
    .select("*")
    .eq("user_id", userId)
    .is("archived_at", null)
    .order("is_favorite", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    if (isMissingToolVaultTableError(error)) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const fallbackItems = parseFallbackVaultItems(
        user?.user_metadata?.tool_vault_fallback,
        userId
      );
      return {
        items: fallbackItems,
        storageMode: "metadata_fallback",
      };
    }

    console.error("[tool-vault.service] Failed to load vault items:", error.message);
    return { items: [], storageMode: "table" };
  }

  let items = ((data ?? []) as ToolVaultRow[]).map(mapToolVaultRow);

  // One-time auto-promotion if items were captured before migration 000014 was applied
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pendingFallback = parseFallbackVaultItems(
    user?.user_metadata?.tool_vault_fallback,
    userId
  );

  if (pendingFallback.length > 0) {
    const existingIds = new Set(items.map((i) => i.id));
    const toPromote = pendingFallback.filter((f) => !existingIds.has(f.id));
    for (const item of toPromote) {
      const { data: inserted } = await supabase
        .from("tool_vault_items")
        .insert({
          id: item.id,
          user_id: userId,
          domain_id: item.domainId,
          category_id: item.categoryId,
          name: item.name,
          description: item.description,
          resource_kind: item.resourceKind,
          url: item.url,
          use_cases: item.useCases || null,
          discovered_from: item.discoveredFrom || null,
          pricing: item.pricing,
          tags: item.tags,
          try_status: item.tryStatus,
          is_favorite: item.isFavorite,
          created_at: item.createdAt,
        })
        .select("*")
        .maybeSingle();

      if (inserted) {
        items = [mapToolVaultRow(inserted as ToolVaultRow), ...items];
      }
    }

    await supabase.auth.updateUser({
      data: { tool_vault_fallback: null },
    });
  }

  return { items, storageMode: "table" };
}
