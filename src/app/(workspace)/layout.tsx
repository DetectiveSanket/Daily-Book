import { Suspense } from "react";
import { connection } from "next/server";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { getHomeInboxSummary } from "@/lib/services/inbox.service";
import { resolveUserProfileSummary } from "@/lib/services/profile.service";

async function AuthenticatedWorkspace({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [summary, inboxSummary] = await Promise.all([
    resolveUserProfileSummary(user),
    getHomeInboxSummary(user.id),
  ]);

  const userSummary = {
    email: summary.email,
    displayName: summary.displayName,
    avatarUrl: summary.avatarUrl,
    timezone: summary.timezone,
  };

  return (
    <WorkspaceShell
      user={userSummary}
      initialUnprocessedCount={inboxSummary.unprocessedCount}
    >
      {children}
    </WorkspaceShell>
  );
}

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <Skeleton className="h-12 w-full rounded-xl mb-6" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}
