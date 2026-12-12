"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  isMissingToolVaultTableError,
  mapToolVaultRow,
  parseFallbackVaultItems,
  type ToolVaultRow,
} from "@/lib/services/tool-vault.service";
import { createClient } from "@/lib/supabase/server";
import {
  inferToolVaultKind,
  inferToolVaultPricing,
} from "@/lib/utils/tool-vault";
import {
  createToolVaultItemSchema,
  updateToolVaultItemSchema,
  type CreateToolVaultItemInput,
  type UpdateToolVaultItemInput,
} from "@/lib/validations/tool-vault";
import type { ToolVaultItemRecord } from "@/types/tool-vault";

export interface ToolVaultActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

function revalidateToolVaultPaths() {
  revalidatePath("/learning");
  revalidatePath("/tasks");
}

export async function createToolVaultItemAction(
  input: CreateToolVaultItemInput
): Promise<ToolVaultActionResult<ToolVaultItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = createToolVaultItemSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid resource details.",
    };
  }

  const d = parsed.data;
  const resolvedKind =
    d.resourceKind ??
    inferToolVaultKind({
      url: d.url,
      name: d.name,
      description: d.description,
    });

  const resolvedPricing =
    d.pricing !== undefined
      ? d.pricing
      : inferToolVaultPricing({
          url: d.url,
          description: d.description,
        });

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tool_vault_items")
    .insert({
      user_id: user.id,
      domain_id: d.domainId ?? null,
      category_id: d.categoryId ?? null,
      name: d.name,
      description: d.description,
      resource_kind: resolvedKind,
      url: d.url ?? null,
      use_cases: d.useCases || null,
      discovered_from: d.discoveredFrom || null,
      pricing: resolvedPricing,
      tags: d.tags,
      try_status: d.tryStatus,
      is_favorite: d.isFavorite,
    })
    .select("*")
    .single();

  if (error) {
    if (isMissingToolVaultTableError(error)) {
      const nowIso = new Date().toISOString();
      const newRecord: ToolVaultItemRecord = {
        id: randomUUID(),
        userId: user.id,
        domainId: d.domainId ?? null,
        categoryId: d.categoryId ?? null,
        name: d.name,
        description: d.description,
        resourceKind: resolvedKind,
        url: d.url ?? null,
        useCases: d.useCases,
        discoveredFrom: d.discoveredFrom,
        pricing: resolvedPricing,
        tags: d.tags,
        tryStatus: d.tryStatus,
        isFavorite: d.isFavorite,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const existingFallback = parseFallbackVaultItems(
        user.user_metadata?.tool_vault_fallback,
        user.id
      );

      const { error: metaErr } = await supabase.auth.updateUser({
        data: {
          tool_vault_fallback: [newRecord, ...existingFallback].slice(0, 100),
        },
      });

      if (metaErr) {
        return { success: false, error: metaErr.message };
      }

      revalidateToolVaultPaths();
      return { success: true, data: newRecord };
    }

    return { success: false, error: error.message };
  }

  revalidateToolVaultPaths();
  return { success: true, data: mapToolVaultRow(data as ToolVaultRow) };
}

export async function updateToolVaultItemAction(
  input: UpdateToolVaultItemInput
): Promise<ToolVaultActionResult<ToolVaultItemRecord>> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateToolVaultItemSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid update details.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {};
  if (d.name !== undefined) patch.name = d.name;
  if (d.description !== undefined) patch.description = d.description;
  if (d.resourceKind !== undefined) patch.resource_kind = d.resourceKind;
  if (d.url !== undefined) patch.url = d.url;
  if (d.useCases !== undefined) patch.use_cases = d.useCases || null;
  if (d.discoveredFrom !== undefined)
    patch.discovered_from = d.discoveredFrom || null;
  if (d.pricing !== undefined) patch.pricing = d.pricing;
  if (d.tags !== undefined) patch.tags = d.tags;
  if (d.tryStatus !== undefined) patch.try_status = d.tryStatus;
  if (d.isFavorite !== undefined) patch.is_favorite = d.isFavorite;
  if (d.domainId !== undefined) patch.domain_id = d.domainId;
  if (d.categoryId !== undefined) patch.category_id = d.categoryId;

  const { data, error } = await supabase
    .from("tool_vault_items")
    .update(patch)
    .eq("id", d.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    if (isMissingToolVaultTableError(error)) {
      const existingFallback = parseFallbackVaultItems(
        user.user_metadata?.tool_vault_fallback,
        user.id
      );
      const target = existingFallback.find((item) => item.id === d.id);
      if (!target) {
        return { success: false, error: "Vault item not found." };
      }

      const updatedRecord: ToolVaultItemRecord = {
        ...target,
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.resourceKind !== undefined
          ? { resourceKind: d.resourceKind }
          : {}),
        ...(d.url !== undefined ? { url: d.url } : {}),
        ...(d.useCases !== undefined ? { useCases: d.useCases } : {}),
        ...(d.discoveredFrom !== undefined
          ? { discoveredFrom: d.discoveredFrom }
          : {}),
        ...(d.pricing !== undefined ? { pricing: d.pricing } : {}),
        ...(d.tags !== undefined ? { tags: d.tags } : {}),
        ...(d.tryStatus !== undefined ? { tryStatus: d.tryStatus } : {}),
        ...(d.isFavorite !== undefined ? { isFavorite: d.isFavorite } : {}),
        ...(d.domainId !== undefined ? { domainId: d.domainId } : {}),
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
        updatedAt: new Date().toISOString(),
      };

      const nextList = existingFallback.map((item) =>
        item.id === d.id ? updatedRecord : item
      );

      const { error: metaErr } = await supabase.auth.updateUser({
        data: { tool_vault_fallback: nextList },
      });

      if (metaErr) {
        return { success: false, error: metaErr.message };
      }

      revalidateToolVaultPaths();
      return { success: true, data: updatedRecord };
    }

    return { success: false, error: error.message };
  }

  revalidateToolVaultPaths();
  return { success: true, data: mapToolVaultRow(data as ToolVaultRow) };
}

export async function deleteToolVaultItemAction(
  id: string
): Promise<ToolVaultActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const { error } = await supabase
    .from("tool_vault_items")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingToolVaultTableError(error)) {
      const existingFallback = parseFallbackVaultItems(
        user.user_metadata?.tool_vault_fallback,
        user.id
      );
      const nextList = existingFallback.filter((item) => item.id !== id);
      const { error: metaErr } = await supabase.auth.updateUser({
        data: { tool_vault_fallback: nextList },
      });
      if (metaErr) {
        return { success: false, error: metaErr.message };
      }
      revalidateToolVaultPaths();
      return { success: true };
    }

    return { success: false, error: error.message };
  }

  revalidateToolVaultPaths();
  return { success: true };
}
