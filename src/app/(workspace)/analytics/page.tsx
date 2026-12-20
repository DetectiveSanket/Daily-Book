import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { getAnalyticsDashboardSeed } from "@/lib/services/analytics.service";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Analytics | Personal Growth OS",
};

async function AnalyticsContent({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);
  const todayDate = getLocalDateInTimezone(profile.timezone);

  const seed = await getAnalyticsDashboardSeed(
    user.id,
    todayDate,
    profile.timezone,
    {
      preset: params.preset,
      from: params.from,
      to: params.to,
    }
  );

  return <AnalyticsDashboard initialData={seed} />;
}

export default function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Skeleton className="h-72 w-full rounded-xl lg:col-span-2" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      }
    >
      <AnalyticsContent searchParams={searchParams} />
    </Suspense>
  );
}
