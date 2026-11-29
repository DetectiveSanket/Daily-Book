import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/profile";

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

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      display_name: displayName,
      timezone,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  return getProfileByUserId(user.id);
}
