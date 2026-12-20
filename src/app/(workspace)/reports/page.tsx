import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ReportsDashboard } from "@/components/reports/reports-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getReportsPayload } from "@/lib/services/reports.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Reports | Personal Growth OS",
};

async function ReportsContent({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; date?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);
  const todayDate = getLocalDateInTimezone(profile.timezone);

  const seed = await getReportsPayload(user.id, todayDate, profile.timezone, {
    type: params.type,
    date: params.date,
  });

  return <ReportsDashboard initialData={seed} />;
}

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-56 w-full rounded-xl" />
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
