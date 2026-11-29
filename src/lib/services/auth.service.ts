import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Verifies the active session JWT claims on the server via Supabase `getClaims()`.
 * Returns true only when a valid authenticated `sub` claim is present.
 */
export async function hasVerifiedSession(): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return false;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  return !error && Boolean(data?.claims?.sub);
}

/**
 * Returns the currently authenticated Supabase user verified on the server,
 * or null if unauthenticated or Supabase is not yet configured.
 */
export async function getCurrentUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

/**
 * Server-side guard for protected routes and server actions.
 * Redirects to `/login` when the session is missing or expired.
 */
export async function requireAuthenticatedUser(
  redirectTo = "/login"
): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(redirectTo);
  }
  return user;
}
