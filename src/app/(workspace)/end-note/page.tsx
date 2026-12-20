import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EndNoteShell } from "@/components/end-note/end-note-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { getEndNoteWorkspaceSeed } from "@/lib/services/end-note.service";
import { resolveUserProfileContext } from "@/lib/services/profile.service";
import { getLocalDateInTimezone, isValidIsoDate } from "@/lib/utils/date";

export const metadata: Metadata = {
  title: "END Note | Personal Growth OS",
};

async function EndNoteContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; date?: string }>;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [profile, params] = await Promise.all([
    resolveUserProfileContext(user),
    searchParams,
  ]);
  if (params.tab === "tasks") {
    redirect("/tasks");
  }

  const todayDate = getLocalDateInTimezone(profile.timezone);
  const selectedDate = isValidIsoDate(params.date) ? params.date : todayDate;
  const initialTab =
    params.tab === "eod" ||
    params.tab === "all" ||
    params.tab === "recurring"
      ? params.tab
      : "plan";

  const seed = await getEndNoteWorkspaceSeed(
    user.id,
    selectedDate,
    todayDate,
    profile.timezone
  );

  return (
    <EndNoteShell
      key={`${seed.selectedDate}-${initialTab}`}
      seed={seed}
      initialTab={initialTab}
    />
  );
}

export default function EndNotePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <EndNoteContent searchParams={searchParams} />
    </Suspense>
  );
}
