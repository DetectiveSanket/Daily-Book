import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const SIGNED_URL_TTL_SECONDS = 3600; // 60 minutes in Supabase Storage
const CACHE_TTL_MS = 45 * 60 * 1000; // Reuse for 45 minutes so browser HTTP image cache hits across refreshes
const MAX_CACHE_ENTRIES = 512;

interface CachedSignedUrlEntry {
  signedUrl: string;
  expiresAt: number;
}

const storageSignedUrlCache = new Map<string, CachedSignedUrlEntry>();

function makeCacheKey(bucket: string, path: string, userId?: string): string {
  return `${userId ?? "scoped"}:${bucket}:${path}`;
}

export function makeBucketPathKey(bucket: string, path: string): string {
  return `${bucket}::${path}`;
}

export function invalidateCachedStorageUrl(
  bucket: string,
  path: string,
  userId?: string
): void {
  const trimmed = path.trim();
  storageSignedUrlCache.delete(makeCacheKey(bucket, trimmed, userId));
  storageSignedUrlCache.delete(makeCacheKey(bucket, trimmed));
}

/**
 * Resolves signed URLs for multiple private Supabase Storage objects using:
 *  1) A bounded 45-minute server-side TTL cache (preserving stable URLs so the
 *     browser caches attachment images instead of re-downloading every load)
 *  2) Single batch `storage.from(bucket).createSignedUrls(paths, 3600)` calls
 *     per bucket instead of N serial/parallel `createSignedUrl` HTTP requests.
 *
 * Returns a Map keyed by `makeBucketPathKey(bucket, path)`.
 */
export async function resolvePrivateStorageSignedUrls(
  items: ReadonlyArray<{ bucket: string; path: string }>,
  userId?: string
): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  if (items.length === 0 || !isSupabaseConfigured()) {
    return results;
  }

  const now = Date.now();
  const uncachedByBucket = new Map<string, Set<string>>();

  for (const item of items) {
    const bucket = item.bucket.trim();
    const path = item.path.trim();
    if (!bucket || !path) continue;

    const outKey = makeBucketPathKey(bucket, path);
    if (results.has(outKey)) continue;

    const cacheKey = makeCacheKey(bucket, path, userId);
    const cached = storageSignedUrlCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      results.set(outKey, cached.signedUrl);
      continue;
    }

    let bucketPaths = uncachedByBucket.get(bucket);
    if (!bucketPaths) {
      bucketPaths = new Set<string>();
      uncachedByBucket.set(bucket, bucketPaths);
    }
    bucketPaths.add(path);
  }

  if (uncachedByBucket.size === 0) {
    return results;
  }

  const supabase = await createClient();

  await Promise.all(
    Array.from(uncachedByBucket.entries()).map(async ([bucket, pathsSet]) => {
      const paths = Array.from(pathsSet);
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);

      if (error || !Array.isArray(data)) {
        return;
      }

      for (const entry of data) {
        if (!entry.path || !entry.signedUrl) continue;

        const outKey = makeBucketPathKey(bucket, entry.path);
        results.set(outKey, entry.signedUrl);

        if (storageSignedUrlCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = storageSignedUrlCache.keys().next().value;
          if (oldestKey) {
            storageSignedUrlCache.delete(oldestKey);
          }
        }

        storageSignedUrlCache.set(makeCacheKey(bucket, entry.path, userId), {
          signedUrl: entry.signedUrl,
          expiresAt: now + CACHE_TTL_MS,
        });
      }
    })
  );

  return results;
}
