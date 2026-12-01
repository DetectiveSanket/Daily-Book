export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Sanitizes a user search string for safe use inside PostgREST `.or()` `ilike` filters.
 * Removes PostgREST filter syntax delimiters (commas, parens) and escapes SQL LIKE wildcards.
 */
export function sanitizeSearchQuery(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  // Remove characters that could break PostgREST `.or()` filter grammar
  const withoutDelimiters = collapsed.replace(/[(),]/g, " ").replace(/\s+/g, " ").trim();
  // Escape SQL LIKE wildcards
  return withoutDelimiters.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Splits `text` into segments so matching occurrences of `query` can be highlighted in UI.
 */
export function getHighlightSegments(
  text: string,
  query: string
): HighlightSegment[] {
  if (!text) return [];
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return [{ text, highlighted: false }];
  }

  const tokens = Array.from(
    new Set(
      cleanQuery
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    )
  );

  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  const escapedTokens = tokens.map((t) =>
    t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const regex = new RegExp(`(${escapedTokens.join("|")})`, "gi");
  const parts = text.split(regex);

  const tokenSet = new Set(tokens.map((t) => t.toLowerCase()));

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      highlighted: tokenSet.has(part.toLowerCase()),
    }));
}

/**
 * Extracts a concise snippet from candidate text fields, centered around the first match.
 */
export function buildSearchSnippet(
  fields: Array<string | null | undefined>,
  query: string,
  maxLength = 140
): string {
  const nonEmpty = fields
    .map((f) => (f ?? "").replace(/\s+/g, " ").trim())
    .filter((f) => f.length > 0);

  if (nonEmpty.length === 0) {
    return "";
  }

  const lowerQuery = query.trim().toLowerCase();
  const firstToken = lowerQuery.split(/\s+/)[0] ?? "";

  const matchedField =
    nonEmpty.find((field) => field.toLowerCase().includes(lowerQuery)) ??
    (firstToken
      ? nonEmpty.find((field) => field.toLowerCase().includes(firstToken))
      : undefined) ??
    nonEmpty[0];

  if (matchedField.length <= maxLength) {
    return matchedField;
  }

  const needle = matchedField.toLowerCase().includes(lowerQuery)
    ? lowerQuery
    : firstToken;
  const matchIdx = needle ? matchedField.toLowerCase().indexOf(needle) : -1;

  if (matchIdx <= 0) {
    return `${matchedField.slice(0, maxLength - 1).trimEnd()}…`;
  }

  const halfWindow = Math.floor((maxLength - needle.length) / 2);
  const start = Math.max(0, matchIdx - halfWindow);
  const end = Math.min(matchedField.length, start + maxLength);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < matchedField.length ? "…" : "";

  return `${prefix}${matchedField.slice(start, end).trim()}${suffix}`;
}
