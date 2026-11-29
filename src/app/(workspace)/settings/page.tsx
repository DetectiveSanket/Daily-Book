import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { SignOutButton } from "@/components/settings/sign-out-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import { ensureProfileForUser } from "@/lib/services/profile.service";

export const metadata: Metadata = {
  title: "Account & Settings | Personal Growth OS",
};

function getInitials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

async function AccountProfileContent() {
  await connection();
  const user = await requireAuthenticatedUser("/login");
  const profile = await ensureProfileForUser(user);

  const displayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string" &&
    user.user_metadata.display_name.trim().length > 0
      ? user.user_metadata.display_name.trim()
      : null) ??
    user.email?.split("@")[0] ??
    "User";

  const email = user.email ?? "No email";
  const timezone =
    profile?.timezone ??
    (typeof user.user_metadata?.timezone === "string" &&
    user.user_metadata.timezone.trim().length > 0
      ? user.user_metadata.timezone.trim()
      : "Asia/Kolkata");
  const isEmailVerified = Boolean(user.email_confirmed_at);
  const initials = getInitials(displayName, email);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Account &amp; Profile
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your verified Personal Growth OS identity and session settings.
          </p>
        </div>
        <SignOutButton />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="border-border/80 bg-surface">
          <CardHeader className="flex flex-row items-center gap-4 space-y-0">
            <Avatar className="h-14 w-14 border border-border">
              {profile?.avatar_url && (
                <AvatarImage src={profile.avatar_url} alt={displayName} />
              )}
              <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="truncate text-lg">{displayName}</CardTitle>
                {isEmailVerified ? (
                  <Badge className="gap-1 bg-success/15 text-success hover:bg-success/15 border-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </Badge>
                ) : (
                  <Badge className="gap-1 bg-warning/15 text-warning hover:bg-warning/15 border-0">
                    <Clock className="h-3.5 w-3.5" />
                    Pending verification
                  </Badge>
                )}
              </div>
              <CardDescription className="mt-1 truncate">
                {email}
              </CardDescription>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <UserIcon className="h-3.5 w-3.5 text-primary" />
                Display Name
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">
                {displayName}
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Mail className="h-3.5 w-3.5 text-primary" />
                Email Address
              </div>
              <p className="mt-1.5 truncate text-sm font-medium text-foreground">
                {email}
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Globe className="h-3.5 w-3.5 text-primary" />
                Timezone
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">
                {timezone}
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Authentication Method
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">
                Email &amp; Password
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-surface">
          <CardHeader>
            <CardTitle className="text-base">Session &amp; Security</CardTitle>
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
                Profile Source
              </p>
              <p className="mt-1 text-xs text-foreground">
                {profile
                  ? "Synced with Supabase profiles table"
                  : "Verified Supabase Auth identity (profiles table pending)"}
              </p>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Profile editing, timezone customization, and reminder preferences
              will be enabled in the upcoming database &amp; settings phases.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-14 w-64 rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <AccountProfileContent />
    </Suspense>
  );
}
