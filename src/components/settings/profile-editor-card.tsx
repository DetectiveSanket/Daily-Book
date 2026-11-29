"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Mail,
  Save,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  removeProfileAvatarAction,
  updateProfileAction,
  uploadProfileAvatarAction,
} from "@/lib/actions/profile";

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function getInitials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ProfileEditorCard({
  initialDisplayName,
  email,
  initialTimezone,
  initialAvatarUrl,
  isEmailVerified,
}: {
  initialDisplayName: string;
  email: string;
  initialTimezone: string;
  initialAvatarUrl: string | null;
  isEmailVerified: boolean;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [isSavingProfile, startSaveTransition] = useTransition();
  const [isUploadingAvatar, startAvatarTransition] = useTransition();

  const initials = getInitials(displayName || initialDisplayName, email);

  const timezoneChoices = TIMEZONE_OPTIONS.includes(timezone)
    ? TIMEZONE_OPTIONS
    : [timezone, ...TIMEZONE_OPTIONS];

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startSaveTransition(async () => {
      const res = await updateProfileAction({
        displayName,
        timezone,
      });

      if (!res.success) {
        toast.error(res.error ?? "Unable to update profile.");
        return;
      }

      toast.success("Profile updated!");
      router.refresh();
    });
  }

  function handleAvatarSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.set("avatar", file);

    startAvatarTransition(async () => {
      const res = await uploadProfileAvatarAction(formData);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      if (!res.success) {
        toast.error(res.error ?? "Unable to upload logo/avatar.");
        return;
      }

      setAvatarUrl(res.data?.avatarUrl ?? null);
      toast.success("Avatar / logo updated!");
      router.refresh();
    });
  }

  function handleRemoveAvatar() {
    startAvatarTransition(async () => {
      const res = await removeProfileAvatarAction();
      if (!res.success) {
        toast.error(res.error ?? "Unable to remove avatar.");
        return;
      }

      setAvatarUrl(null);
      toast.info("Avatar removed.");
      router.refresh();
    });
  }

  return (
    <Card className="border-border/80 bg-surface">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar className="h-16 w-16 border border-border">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="truncate text-lg">
              {displayName || initialDisplayName}
            </CardTitle>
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
          <CardDescription className="truncate">{email}</CardDescription>

          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarSelected}
              className="hidden"
              aria-label="Upload profile logo or avatar"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isUploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 gap-1.5 text-xs"
            >
              {isUploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {isUploadingAvatar ? "Uploading..." : "Upload Logo / Avatar"}
            </Button>

            {avatarUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isUploadingAvatar}
                onClick={handleRemoveAvatar}
                className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="pt-6">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="profile-display-name"
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
              >
                <UserIcon className="h-3.5 w-3.5 text-primary" />
                Display Name
              </Label>
              <Input
                id="profile-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your display name"
                minLength={2}
                maxLength={60}
                required
                disabled={isSavingProfile}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="profile-timezone"
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Globe className="h-3.5 w-3.5 text-primary" />
                Local Timezone
              </Label>
              <select
                id="profile-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                disabled={isSavingProfile}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {timezoneChoices.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Mail className="h-3.5 w-3.5 text-primary" />
              Account Email (Verified Identity)
            </div>
            <p className="mt-1 truncate text-sm font-medium text-foreground">
              {email}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-muted-foreground">
              Logos/avatars are stored privately in Supabase Storage (max 2 MB:
              PNG, JPG, WebP, GIF).
            </p>
            <Button
              type="submit"
              disabled={isSavingProfile}
              className="gap-1.5 shrink-0"
            >
              {isSavingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
