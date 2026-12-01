import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { InboxDashboard } from "@/components/inbox/inbox-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { getInboxDashboardSeed } from "@/lib/services/inbox.service";
import { ensureProfileForUser } from "@/lib/services/profile.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "Inbox | Personal Growth OS",
};

async function InboxContent({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const profile = await ensureProfileForUser(user);
  const params = await searchParams;
  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayDate = getLocalDateInTimezone(timezone);

  const seed = await getInboxDashboardSeed(user.id, todayDate);

  return (
    <InboxDashboard
      key={params.item ?? "default"}
      seed={seed}
      initialItemId={params.item ?? null}
    />
  );
}

export default function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      }
    >
      <InboxContent searchParams={searchParams} />
    </Suspense>
  );
}
