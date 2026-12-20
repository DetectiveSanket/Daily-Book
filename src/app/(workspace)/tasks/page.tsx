import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { TasksHubDashboard } from "@/components/tasks/tasks-hub-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getTasksHubSeed } from "@/lib/services/tasks.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";
import { isValidTaskHubTab } from "@/lib/utils/tasks-hub";

export const metadata: Metadata = {
  title: "Tasks | Personal Growth OS",
};

async function TasksContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; highlight?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);

  const todayDate = getLocalDateInTimezone(profile.timezone);
  const initialTab = isValidTaskHubTab(params.tab) ? params.tab : "completed";
  const highlightId =
    typeof params.highlight === "string" && params.highlight.trim()
      ? params.highlight.trim()
      : null;

  const seed = await getTasksHubSeed(user.id, todayDate, profile.timezone);

  return (
    <TasksHubDashboard
      key={`${initialTab}-${highlightId ?? "none"}`}
      seed={seed}
      initialTab={initialTab}
      highlightId={highlightId}
    />
  );
}

export default function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; highlight?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-16 w-72 rounded-xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-20 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <TasksContent searchParams={searchParams} />
    </Suspense>
  );
}
