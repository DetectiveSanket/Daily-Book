import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/profile";

export const PRIVATE_AVATAR_BUCKET = "personal-growth-private";

export interface ResolvedProfileSummary {
  displayName: string;
  email: string;
  timezone: string;
  avatarUrl: string | null;
  avatarStoragePath: string | null;
  hasProfilesTable: boolean;
}

async function fetchProfileRecord(userId: string): Promise<{
  profile: Profile | null;
  tableAvailable: boolean;
}> {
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

/**
 * Fetches the authenticated user's profile row from `public.profiles`.
 * Returns null if not found or if the database migration hasn't been applied yet.
 */
export async function getProfileByUserId(
  userId: string
): Promise<Profile | null> {
  const { profile } = await fetchProfileRecord(userId);
  return profile;
}

/**
 * Idempotently ensures a single profile row exists for an already-registered
 * user when `public.profiles` is deployed remotely.
 * If the `profiles` table has not been applied yet, returns null gracefully so
 * the app falls back to verified Supabase Auth user data.
 * Uses `onConflict: "id"` with `ignoreDuplicates: true` so it never creates
 * duplicate profiles.
 */
export async function ensureProfileForUser(
  user: User
): Promise<Profile | null> {
  const { profile, tableAvailable } = await fetchProfileRecord(user.id);
  if (profile || !tableAvailable) {
    return profile;
  }

  const supabase = await createClient();
  const displayName =
    typeof user.user_metadata?.display_name === "string" &&
    user.user_metadata.display_name.trim().length > 0
      ? user.user_metadata.display_name.trim()
      : null;

  const timezone =
    typeof user.user_metadata?.timezone === "string" &&
    user.user_metadata.timezone.trim().length > 0
      ? user.user_metadata.timezone.trim()
      : "Asia/Kolkata";

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.trim().length > 0
      ? user.user_metadata.avatar_url.trim()
      : null;

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      display_name: displayName,
      timezone,
      avatar_url: avatarUrl,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  return getProfileByUserId(user.id);
}

/**
 * Resolves a stored avatar path (in private Supabase Storage) or external URL
 * into a browser-usable signed URL without making the bucket public.
 */
export async function resolveProfileAvatarUrl(
  rawAvatarPathOrUrl: string | null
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

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(PRIVATE_AVATAR_BUCKET)
    .createSignedUrl(trimmed, 3600);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

/**
 * Builds the unified profile summary for WorkspaceShell and Account/Settings
 * from `public.profiles` (if deployed) and verified Supabase Auth metadata.
 */
export async function resolveUserProfileSummary(
  user: User
): Promise<ResolvedProfileSummary> {
  const profile = await ensureProfileForUser(user);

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

  const displayName =
    profile?.display_name?.trim() ||
    metaDisplayName ||
    user.email?.split("@")[0] ||
    "User";

  const timezone = profile?.timezone?.trim() || metaTimezone || "Asia/Kolkata";
  const avatarStoragePath = profile?.avatar_url?.trim() || metaAvatar || null;
  const avatarUrl = await resolveProfileAvatarUrl(avatarStoragePath);

  return {
    displayName,
    email: user.email ?? "",
    timezone,
    avatarUrl,
    avatarStoragePath,
    hasProfilesTable: Boolean(profile),
  };
}
