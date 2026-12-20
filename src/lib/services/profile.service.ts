import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/profile";

export const PRIVATE_AVATAR_BUCKET = "personal-growth-private";

const AVATAR_SIGNED_URL_TTL_SECONDS = 3600; // 60 minutes in Supabase Storage
const AVATAR_CACHE_TTL_MS = 45 * 60 * 1000; // Reuse for 45 minutes so browser HTTP cache hits across navigations
const MAX_AVATAR_CACHE_ENTRIES = 256;

interface CachedSignedAvatarEntry {
  signedUrl: string;
  expiresAt: number;
}

const avatarSignedUrlCache = new Map<string, CachedSignedAvatarEntry>();

function buildAvatarCacheKey(storagePath: string, userId?: string): string {
  return `${userId ?? "scoped"}:${storagePath}`;
}

export function invalidateCachedAvatarUrl(
  rawStoragePath?: string | null,
  userId?: string
): void {
  if (!rawStoragePath) {
    if (userId) {
      const prefix = `${userId}:`;
      for (const key of avatarSignedUrlCache.keys()) {
        if (key.startsWith(prefix)) {
          avatarSignedUrlCache.delete(key);
        }
      }
    }
    return;
  }

  const trimmed = rawStoragePath.trim();
  avatarSignedUrlCache.delete(buildAvatarCacheKey(trimmed, userId));
  avatarSignedUrlCache.delete(buildAvatarCacheKey(trimmed));
}

export interface ResolvedProfileContext {
  displayName: string;
  email: string;
  timezone: string;
  avatarStoragePath: string | null;
  hasProfilesTable: boolean;
}

export interface ResolvedProfileSummary extends ResolvedProfileContext {
  avatarUrl: string | null;
}

const fetchProfileRecordCached = cache(
  async (
    userId: string
  ): Promise<{
    profile: Profile | null;
    tableAvailable: boolean;
  }> => {
    if (!isSupabaseConfigured()) {
      return { profile: null, tableAvailable: false };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, timezone, avatar_url, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      return { profile: null, tableAvailable: false };
    }

    return { profile: data as Profile | null, tableAvailable: true };
  }
);

/**
 * Fetches the authenticated user's profile row from `public.profiles`.
 * Returns null if not found or if the database migration hasn't been applied yet.
 * Memoized per-request by `userId`.
 */
export async function getProfileByUserId(
  userId: string
): Promise<Profile | null> {
  const { profile } = await fetchProfileRecordCached(userId);
  return profile;
}

const ensureProfileByScalarFieldsCached = cache(
  async (
    userId: string,
    metaDisplayName: string | null,
    metaTimezone: string,
    metaAvatarUrl: string | null
  ): Promise<Profile | null> => {
    const { profile, tableAvailable } = await fetchProfileRecordCached(userId);
    if (profile || !tableAvailable) {
      return profile;
    }

    const supabase = await createClient();
    await supabase.from("profiles").upsert(
      {
        id: userId,
        display_name: metaDisplayName,
        timezone: metaTimezone,
        avatar_url: metaAvatarUrl,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, timezone, avatar_url, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle();

    return (data as Profile | null) ?? null;
  }
);

function extractUserMetadataFields(user: User): {
  metaDisplayName: string | null;
  metaTimezone: string | null;
  metaAvatar: string | null;
} {
  const metaDisplayName =
    typeof user.user_metadata?.display_name === "string" &&
    user.user_metadata.display_name.trim().length > 0
      ? user.user_metadata.display_name.trim()
      : null;

  const metaTimezone =
    typeof user.user_metadata?.timezone === "string" &&
    user.user_metadata.timezone.trim().length > 0
      ? user.user_metadata.timezone.trim()
      : null;

  const metaAvatar =
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.trim().length > 0
      ? user.user_metadata.avatar_url.trim()
      : null;

  return { metaDisplayName, metaTimezone, metaAvatar };
}

/**
 * Idempotently ensures a single profile row exists for an already-registered
 * user when `public.profiles` is deployed remotely.
 * Memoized per-request so concurrent layout + page renders share one DB query.
 */
export async function ensureProfileForUser(
  user: User
): Promise<Profile | null> {
  const { metaDisplayName, metaTimezone, metaAvatar } =
    extractUserMetadataFields(user);

  return ensureProfileByScalarFieldsCached(
    user.id,
    metaDisplayName,
    metaTimezone ?? "Asia/Kolkata",
    metaAvatar
  );
}

const signAvatarStoragePathCached = cache(
  async (trimmedPath: string, userId?: string): Promise<string | null> => {
    const now = Date.now();
    const cacheKey = buildAvatarCacheKey(trimmedPath, userId);
    const cached = avatarSignedUrlCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.signedUrl;
    }

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from(PRIVATE_AVATAR_BUCKET)
      .createSignedUrl(trimmedPath, AVATAR_SIGNED_URL_TTL_SECONDS);

    if (error || !data?.signedUrl) {
      return null;
    }

    if (avatarSignedUrlCache.size >= MAX_AVATAR_CACHE_ENTRIES) {
      const oldestKey = avatarSignedUrlCache.keys().next().value;
      if (oldestKey) {
        avatarSignedUrlCache.delete(oldestKey);
      }
    }

    avatarSignedUrlCache.set(cacheKey, {
      signedUrl: data.signedUrl,
      expiresAt: now + AVATAR_CACHE_TTL_MS,
    });

    return data.signedUrl;
  }
);

/**
 * Resolves a stored avatar path (in private Supabase Storage) or external URL
 * into a browser-usable signed URL without making the bucket public.
 * Reuses a 45-minute cached signed URL per immutable avatar storage path so:
 *  1) Supabase Storage `createSignedUrl` is not called on every navigation, and
 *  2) The browser keeps a stable URL across routes and serves the avatar from HTTP cache.
 */
export async function resolveProfileAvatarUrl(
  rawAvatarPathOrUrl: string | null,
  userId?: string
): Promise<string | null> {
  if (!rawAvatarPathOrUrl || rawAvatarPathOrUrl.trim().length === 0) {
    return null;
  }

  const trimmed = rawAvatarPathOrUrl.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (!isSupabaseConfigured()) {
    return null;
  }

  return signAvatarStoragePathCached(trimmed, userId);
}

/**
 * Resolves display name, email, timezone, and avatar storage path WITHOUT
 * making a Supabase Storage `createSignedUrl` call.
 * Ideal for workspace pages, Route Handlers, and Server Actions that only need
 * `timezone` or `displayName`.
 */
export async function resolveUserProfileContext(
  user: User
): Promise<ResolvedProfileContext> {
  const profile = await ensureProfileForUser(user);
  const { metaDisplayName, metaTimezone, metaAvatar } =
    extractUserMetadataFields(user);

  const displayName =
    profile?.display_name?.trim() ||
    metaDisplayName ||
    user.email?.split("@")[0] ||
    "User";

  const timezone = profile?.timezone?.trim() || metaTimezone || "Asia/Kolkata";
  const avatarStoragePath = profile?.avatar_url?.trim() || metaAvatar || null;

  return {
    displayName,
    email: user.email ?? "",
    timezone,
    avatarStoragePath,
    hasProfilesTable: Boolean(profile),
  };
}

/**
 * Builds the unified profile summary (including signed `avatarUrl`) for
 * WorkspaceShell and Account/Settings.
 */
export async function resolveUserProfileSummary(
  user: User
): Promise<ResolvedProfileSummary> {
  const context = await resolveUserProfileContext(user);
  const avatarUrl = await resolveProfileAvatarUrl(
    context.avatarStoragePath,
    user.id
  );

  return {
    ...context,
    avatarUrl,
  };
}
