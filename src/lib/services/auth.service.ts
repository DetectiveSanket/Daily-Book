import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Verifies the active session JWT claims on the server via Supabase `getClaims()`.
 * Memoized per-request so multiple callers in the same render share one check.
 */
export const hasVerifiedSession = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured()) {
    return false;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  return !error && Boolean(data?.claims?.sub);
});

/**
 * Returns the currently authenticated Supabase user verified on the server,
 * or null if unauthenticated or Supabase is not yet configured.
 *
 * Performance optimizations:
 * - Calls `supabase.auth.getUser()` directly without a redundant preceding
 *   `getClaims()` call (`getUser()` returns immediately with 0 network calls
 *   when no session cookie exists, and avoids double `/auth/v1/user` HTTP
 *   requests on HS256 projects).
 * - Wrapped in `React.cache()` so `(workspace)/layout.tsx`, child `page.tsx`,
 *   and downstream services execute at most 1 Auth verification per request.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});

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
