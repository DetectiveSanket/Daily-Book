import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { homeDashboardService } from "@/lib/services/dashboard.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getLocalDateInTimezone, isValidIsoDate } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Home | Personal Growth OS",
};

async function HomeContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; task?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);

  const displayName =
    !user.email && profile.displayName === "User"
      ? "there"
      : profile.displayName;

  const timezone = profile.timezone;
  const todayLocal = getLocalDateInTimezone(timezone);
  const seed = await homeDashboardService.getHomeDashboardSeed(
    user.id,
    todayLocal
  );
  const initialDate = isValidIsoDate(params.date) ? params.date : seed.initialDate;

  return (
    <HomeDashboard
      key={`${initialDate}-${params.task ?? "default"}`}
      seed={{ ...seed, initialDate }}
      displayName={displayName}
      timezone={timezone}
      highlightTaskId={params.task ?? null}
    />
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; task?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)_290px]">
            <Skeleton className="h-80 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}
