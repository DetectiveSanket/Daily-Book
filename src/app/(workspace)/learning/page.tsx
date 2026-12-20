import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { LearningDashboard } from "@/components/learning/learning-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { getLearningWorkspaceSeed } from "@/lib/services/learning.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Learning & Exploring | Personal Growth OS",
};

async function LearningContent({
  searchParams,
}: {
  searchParams: Promise<{ item?: string; tab?: string; vault?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);
  const todayDate = getLocalDateInTimezone(profile.timezone);

  const seed = await getLearningWorkspaceSeed(
    user.id,
    todayDate,
    profile.timezone
  );

  const initialTab =
    params.tab === "vault" ||
    params.tab === "domains" ||
    params.tab === "progress"
      ? params.tab
      : "topics";

  return (
    <LearningDashboard
      key={`${params.item ?? "default"}-${initialTab}-${params.vault ?? "none"}`}
      seed={seed}
      initialItemId={params.item ?? null}
      initialTab={initialTab}
      highlightVaultId={params.vault ?? null}
    />
  );
}

export default function LearningPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string; tab?: string; vault?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <LearningContent searchParams={searchParams} />
    </Suspense>
  );
}
