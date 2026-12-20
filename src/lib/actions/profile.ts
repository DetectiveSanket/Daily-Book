"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/services/auth.service";
import {
  invalidateCachedAvatarUrl,
  PRIVATE_AVATAR_BUCKET,
  resolveProfileAvatarUrl,
} from "@/lib/services/profile.service";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(60, "Display name must be 60 characters or fewer"),
  timezone: z.string().trim().min(1, "Timezone is required"),
});

export interface ProfileActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

async function syncProfilesTableIfPresent(
  userId: string,
  patch: { display_name?: string; timezone?: string; avatar_url?: string | null }
) {
  const supabase = await createClient();
  // Silently skip if `public.profiles` hasn't been deployed remotely yet.
  await supabase.from("profiles").upsert(
    {
      id: userId,
      ...patch,
    },
    { onConflict: "id" }
  );
}

export async function updateProfileAction(input: {
  displayName: string;
  timezone: string;
}): Promise<ProfileActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile details.",
    };
  }

  const supabase = await createClient();
  const { error: authError } = await supabase.auth.updateUser({
    data: {
      display_name: parsed.data.displayName,
      timezone: parsed.data.timezone,
    },
  });

  if (authError) {
    return { success: false, error: authError.message };
  }

  await syncProfilesTableIfPresent(user.id, {
    display_name: parsed.data.displayName,
    timezone: parsed.data.timezone,
  });

  revalidatePath("/", "layout");
  return { success: true };
}

export async function uploadProfileAvatarAction(
  formData: FormData
): Promise<ProfileActionResult<{ avatarUrl: string | null }>> {
  const user = await requireAuthenticatedUser("/login");
  const file = formData.get("avatar");

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Please select an image file to upload." };
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      success: false,
      error: "Only JPEG, PNG, WebP, or GIF images are supported.",
    };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return {
      success: false,
      error: "Logo/avatar image must be 2 MB or smaller.",
    };
  }

  const ext = EXT_MAP[file.type] ?? "png";
  const storagePath = `${user.id}/profile/avatar-${Date.now()}.${ext}`;
  const supabase = await createClient();

  // Remove previous avatar object(s) in user's profile folder if present
  const oldAvatarPath =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null;

  const { error: uploadError } = await supabase.storage
    .from(PRIVATE_AVATAR_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    const msg = uploadError.message.toLowerCase();
    if (msg.includes("bucket") || msg.includes("not found")) {
      return {
        success: false,
        error:
          "Private storage bucket 'personal-growth-private' is not created in Supabase yet. Apply migration 000005 first.",
      };
    }
    return { success: false, error: uploadError.message };
  }

  if (
    oldAvatarPath &&
    oldAvatarPath.startsWith(`${user.id}/profile/`) &&
    oldAvatarPath !== storagePath
  ) {
    await supabase.storage.from(PRIVATE_AVATAR_BUCKET).remove([oldAvatarPath]);
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: { avatar_url: storagePath },
  });

  if (authError) {
    return { success: false, error: authError.message };
  }

  await syncProfilesTableIfPresent(user.id, { avatar_url: storagePath });
  invalidateCachedAvatarUrl(oldAvatarPath, user.id);

  const signedUrl = await resolveProfileAvatarUrl(storagePath, user.id);
  revalidatePath("/", "layout");

  return { success: true, data: { avatarUrl: signedUrl } };
}

export async function removeProfileAvatarAction(): Promise<ProfileActionResult> {
  const user = await requireAuthenticatedUser("/login");
  const supabase = await createClient();

  const oldAvatarPath =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null;

  if (oldAvatarPath && oldAvatarPath.startsWith(`${user.id}/profile/`)) {
    await supabase.storage.from(PRIVATE_AVATAR_BUCKET).remove([oldAvatarPath]);
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: { avatar_url: null },
  });

  if (authError) {
    return { success: false, error: authError.message };
  }

  await syncProfilesTableIfPresent(user.id, { avatar_url: null });
  invalidateCachedAvatarUrl(oldAvatarPath, user.id);
  revalidatePath("/", "layout");
  return { success: true };
}
