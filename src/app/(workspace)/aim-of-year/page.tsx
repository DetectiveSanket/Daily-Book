import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getDayOfYear, getDaysInYear } from "date-fns";
import { AimOfYearDashboard } from "@/components/aim-of-year/aim-of-year-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { aimOfYearService } from "@/lib/services/aim-of-year.service";

export const metadata: Metadata = {
  title: "Aim of the Year | Personal Growth OS",
};

async function AimOfYearContent() {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const now = new Date();
  const currentYear = now.getFullYear();
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now);
  const dayOfYear = getDayOfYear(now);
  const totalDaysInYear = getDaysInYear(now);

  const seed = await aimOfYearService.getAimOfYearSeed(
    user.id,
    currentYear,
    todayIso,
    todayLabel,
    dayOfYear,
    totalDaysInYear
  );

  return <AimOfYearDashboard seed={seed} />;
}

export default function AimOfYearPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-44 w-full rounded-xl" />
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <AimOfYearContent />
    </Suspense>
  );
}
