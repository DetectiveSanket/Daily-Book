import { Suspense } from "react";
import type { Metadata } from "next";
import { EndNoteShell } from "@/components/end-note/end-note-shell";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "END Note | Personal Growth OS",
};

async function EndNoteContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab =
    params.tab === "eod" || params.tab === "all" ? params.tab : "plan";

  return <EndNoteShell initialTab={initialTab} />;
}

export default function EndNotePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <EndNoteContent searchParams={searchParams} />
    </Suspense>
  );
}
