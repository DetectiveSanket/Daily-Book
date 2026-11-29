import { Suspense } from "react";
import { connection } from "next/server";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { ensureProfileForUser } from "@/lib/services/profile.service";

async function AuthenticatedWorkspace({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const profile = await ensureProfileForUser(user);

  const displayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ??
    user.email?.split("@")[0] ??
    "User";

  const userSummary = {
    email: user.email ?? "",
    displayName,
    avatarUrl: profile?.avatar_url ?? null,
    timezone: profile?.timezone ?? "Asia/Kolkata",
  };

  return <WorkspaceShell user={userSummary}>{children}</WorkspaceShell>;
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
