import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { MilestonesDashboard } from "@/components/milestones/milestones-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { getMilestonesWorkspaceSeed } from "@/lib/services/milestones.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Milestones | Personal Growth OS",
};

async function MilestonesContent({
  searchParams,
}: {
  searchParams: Promise<{ milestone?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);
  const todayDate = getLocalDateInTimezone(profile.timezone);

  const seed = await getMilestonesWorkspaceSeed(
    user.id,
    todayDate,
    profile.timezone
  );

  return (
    <MilestonesDashboard
      key={params.milestone ?? "default"}
      seed={seed}
      initialMilestoneId={params.milestone ?? null}
    />
  );
}

export default function MilestonesPage({
  searchParams,
}: {
  searchParams: Promise<{ milestone?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-20 w-full rounded-xl" />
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
      <MilestonesContent searchParams={searchParams} />
    </Suspense>
  );
}
