import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ShieldCheck } from "lucide-react";
import { BackupExportSection } from "@/components/settings/backup-export-section";
import { NotificationSettingsSection } from "@/components/settings/notification-settings-section";
import { ProfileEditorCard } from "@/components/settings/profile-editor-card";
import { SignOutButton } from "@/components/settings/sign-out-button";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  getNotificationSystemStatus,
  getUserNotificationPreferences,
} from "@/lib/services/notifications.service";
import { resolveUserProfileSummary } from "@/lib/services/profile.service";

export const metadata: Metadata = {
  title: "Account & Settings | Personal Growth OS",
};

async function AccountProfileContent() {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const [summary, notificationPreferences] = await Promise.all([
    resolveUserProfileSummary(user),
    getUserNotificationPreferences(user),
  ]);
  const notificationSystemStatus = getNotificationSystemStatus();
  const isEmailVerified = Boolean(user.email_confirmed_at);
  const lastBackupAt =
    typeof user.user_metadata?.last_backup_at === "string"
      ? user.user_metadata.last_backup_at
      : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Account &amp; Profile
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Update your display name, local timezone, and personal logo/avatar.
          </p>
        </div>
        <SignOutButton />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <ProfileEditorCard
          initialDisplayName={summary.displayName}
          email={summary.email}
          initialTimezone={summary.timezone}
          initialAvatarUrl={summary.avatarUrl}
          isEmailVerified={isEmailVerified}
        />

        <Card className="border-border/80 bg-surface">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Session &amp; Security
            </CardTitle>
            <CardDescription>
              Cookie-based SSR authentication powered by Supabase Auth.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Account ID
              </p>
              <p className="mt-1 break-all font-mono text-xs text-foreground">
                {user.id}
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Authentication Method
              </p>
              <p className="mt-1 text-xs font-medium text-foreground">
                Email &amp; Password
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Profile Storage
              </p>
              <p className="mt-1 text-xs text-foreground">
                {summary.hasProfilesTable
                  ? "Synced with Supabase profiles table & Auth metadata"
                  : "Synced with Supabase Auth metadata (profiles table migration pending)"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Separator />

      <NotificationSettingsSection
        initialPreferences={notificationPreferences}
        systemStatus={notificationSystemStatus}
        timezone={summary.timezone}
      />

      <Separator />

      <BackupExportSection
        initialLastBackupAt={lastBackupAt}
        timezone={summary.timezone}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-14 w-64 rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <Skeleton className="h-80 w-full rounded-xl" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <AccountProfileContent />
    </Suspense>
  );
}
