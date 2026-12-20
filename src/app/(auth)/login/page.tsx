import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { hasVerifiedSession } from "@/lib/services/auth.service";
import { sanitizeInternalRedirectPath } from "@/lib/utils/notifications";

export const metadata: Metadata = {
  title: "Sign In | Personal Growth OS",
};

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "Authentication callback failed or expired. Please try signing in again.",
  supabase_not_configured:
    "Supabase environment variables are not configured yet.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeInternalRedirectPath(params.next, "/home");

  const isAuthenticated = await hasVerifiedSession();
  if (isAuthenticated) {
    redirect(nextPath);
  }

  const callbackError = params.error
    ? ERROR_MESSAGES[params.error] ?? "Authentication failed. Please try again."
    : undefined;

  return <LoginForm callbackError={callbackError} nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-[360px] w-full rounded-xl" />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
