import type {
  ToolVaultItemRecord,
  ToolVaultKind,
  ToolVaultPricing,
  ToolVaultTryStatus,
} from "@/types/tool-vault";

/**
 * Normalizes an optional URL entered by the user:
 * - Empty/whitespace -> null
 * - Bare domain like `github.com/org/repo` -> `https://github.com/org/repo`
 */
export function normalizeOptionalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  // Auto-prepend https:// when user pastes a domain/path without scheme
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Automatically infers the most likely resource kind from a URL and/or description
 * when the user doesn't pick one explicitly during quick-add.
 */
export function inferToolVaultKind(params: {
  url?: string | null;
  name?: string | null;
  description?: string | null;
}): ToolVaultKind {
  const normalizedUrl = normalizeOptionalUrl(params.url)?.toLowerCase() ?? "";
  const text = `${params.name ?? ""} ${params.description ?? ""}`.toLowerCase();

  if (
    normalizedUrl.includes("github.com") ||
    normalizedUrl.includes("gitlab.com") ||
    /\b(github|gitlab|open[-\s]?source\s+.*\brepo|\brepo(sitory)?\b)/.test(text)
  ) {
    return "github_repo";
  }

  if (
    normalizedUrl.includes("youtube.com") ||
    normalizedUrl.includes("youtu.be") ||
    normalizedUrl.includes("twitch.tv") ||
    /\b(youtube\s+channel|channel|podcast|creator)\b/.test(text)
  ) {
    return "channel";
  }

  if (
    normalizedUrl.includes("huggingface.co") ||
    normalizedUrl.includes("replicate.com") ||
    normalizedUrl.includes("ollama.com") ||
    /\b(llm|voice\s+clon|tts|diffusion|ai\s+model)\b/.test(text)
  ) {
    return "ai_model";
  }

  if (
    normalizedUrl.includes("npmjs.com") ||
    normalizedUrl.includes("pypi.org") ||
    normalizedUrl.includes("crates.io") ||
    /\b(npm\s+package|sdk|framework|library)\b/.test(text)
  ) {
    return "library";
  }

  if (normalizedUrl && /\b(website|portal|directory|platform)\b/.test(text)) {
    return "website";
  }

  return "tool";
}

/**
 * Infers open_source pricing when description mentions open-source or URL is a GitHub repo.
 */
export function inferToolVaultPricing(params: {
  url?: string | null;
  description?: string | null;
}): ToolVaultPricing | null {
  const normalizedUrl = normalizeOptionalUrl(params.url)?.toLowerCase() ?? "";
  const desc = (params.description ?? "").toLowerCase();
  if (
    /\bopen[-\s]?source\b/.test(desc) ||
    normalizedUrl.includes("github.com")
  ) {
    return "open_source";
  }
  if (/\b100%\s*free\b|\bfree\s+tool\b/.test(desc)) {
    return "free";
  }
  return null;
}

/**
 * Parses comma-separated or `#tag` input into clean, lowercase, deduplicated tags.
 */
export function parseToolVaultTags(
  raw: string | readonly string[] | null | undefined
): string[] {
  if (!raw) return [];
  const parts = Array.isArray(raw) ? raw : String(raw).split(/[,]+/);
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const part of parts) {
    const cleaned = String(part)
      .trim()
      .replace(/^#+/, "")
      .toLowerCase()
      .slice(0, 32);
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      tags.push(cleaned);
    }
    if (tags.length >= 15) break;
  }

  return tags;
}

export function extractHostnameFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}

export interface ToolVaultFilterCriteria {
  query?: string;
  kind?: "all" | ToolVaultKind;
  pricing?: "all" | ToolVaultPricing;
  tryStatus?: "all" | ToolVaultTryStatus;
  domainId?: string;
  favoritesOnly?: boolean;
  tag?: string | null;
}

export function filterToolVaultItems(
  items: readonly ToolVaultItemRecord[],
  criteria: ToolVaultFilterCriteria,
  domainNameById?: ReadonlyMap<string, string>
): ToolVaultItemRecord[] {
  const q = (criteria.query ?? "").trim().toLowerCase();
  const activeTag = criteria.tag?.trim().toLowerCase() || null;

  return items.filter((item) => {
    if (criteria.favoritesOnly && !item.isFavorite) return false;
    if (criteria.kind && criteria.kind !== "all" && item.resourceKind !== criteria.kind) {
      return false;
    }
    if (
      criteria.pricing &&
      criteria.pricing !== "all" &&
      item.pricing !== criteria.pricing
    ) {
      return false;
    }
    if (
      criteria.tryStatus &&
      criteria.tryStatus !== "all" &&
      item.tryStatus !== criteria.tryStatus
    ) {
      return false;
    }
    if (criteria.domainId && criteria.domainId !== "all") {
      if (criteria.domainId === "unassigned") {
        if (item.domainId !== null) return false;
      } else if (item.domainId !== criteria.domainId) {
        return false;
      }
    }
    if (activeTag && !item.tags.some((t) => t.toLowerCase() === activeTag)) {
      return false;
    }
    if (q) {
      const domainName =
        item.domainId && domainNameById
          ? domainNameById.get(item.domainId) ?? ""
          : "";
      const haystack = [
        item.name,
        item.description,
        item.useCases,
        item.discoveredFrom,
        item.url ?? "",
        item.tags.join(" "),
        domainName,
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
