import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { format } from "date-fns";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { homeDashboardService } from "@/lib/services/dashboard.service";
import { ensureProfileForUser } from "@/lib/services/profile.service";

export const metadata: Metadata = {
  title: "Home | Personal Growth OS",
};

async function HomeContent() {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const profile = await ensureProfileForUser(user);

  const displayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ??
    user.email?.split("@")[0] ??
    "there";

  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayLocal = format(new Date(), "yyyy-MM-dd");
  const seed = await homeDashboardService.getHomeDashboardSeed(
    user.id,
    todayLocal
  );

  return (
    <HomeDashboard seed={seed} displayName={displayName} timezone={timezone} />
  );
}

export default function HomePage() {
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
      <HomeContent />
    </Suspense>
  );
}
