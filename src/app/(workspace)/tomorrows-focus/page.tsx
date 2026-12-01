import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { TomorrowsFocusDashboard } from "@/components/tomorrows-focus/tomorrows-focus-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { ensureProfileForUser } from "@/lib/services/profile.service";
import { getTomorrowsFocusSeed } from "@/lib/services/tomorrows-focus.service";
import {
  addDaysToIsoDate,
  getLocalDateInTimezone,
  isValidIsoDate,
} from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Tomorrow's Focus | Personal Growth OS",
};

async function TomorrowsFocusContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const profile = await ensureProfileForUser(user);
  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayDate = getLocalDateInTimezone(timezone);
  const defaultTomorrowDate = addDaysToIsoDate(todayDate, 1);

  const params = await searchParams;
  const selectedDate = isValidIsoDate(params.date)
    ? params.date
    : defaultTomorrowDate;

  const seed = await getTomorrowsFocusSeed({
    userId: user.id,
    selectedDate,
    todayDate,
    defaultTomorrowDate,
    timezone,
  });

  return <TomorrowsFocusDashboard initialSeed={seed} />;
}

export default function TomorrowsFocusPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <TomorrowsFocusContent searchParams={searchParams} />
    </Suspense>
  );
}
