import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchSnippet,
  getHighlightSegments,
  sanitizeSearchQuery,
} from "../src/lib/utils/search-highlight.ts";
import { searchQuerySchema } from "../src/lib/validations/search.ts";

test("sanitizeSearchQuery strips PostgREST delimiters and escapes LIKE wildcards", () => {
  assert.equal(sanitizeSearchQuery("  hello   world "), "hello world");
  assert.equal(sanitizeSearchQuery("100%_done"), "100\\%\\_done");
  assert.equal(
    sanitizeSearchQuery("foo,title.ilike.%bar%"),
    "foo title.ilike.\\%bar\\%"
  );
  assert.equal(sanitizeSearchQuery("(test)"), "test");
});

test("getHighlightSegments highlights matching tokens case-insensitively", () => {
  const segments = getHighlightSegments("Read PostgreSQL RLS policy", "rls");
  assert.deepEqual(segments, [
    { text: "Read PostgreSQL ", highlighted: false },
    { text: "RLS", highlighted: true },
    { text: " policy", highlighted: false },
  ]);
});

test("buildSearchSnippet centers excerpt around the first matching term", () => {
  const longText =
    "A".repeat(80) + " PostgreSQL indexing strategy " + "B".repeat(80);
  const snippet = buildSearchSnippet([null, longText], "PostgreSQL", 60);
  assert.ok(snippet.includes("PostgreSQL"));
  assert.ok(snippet.length <= 62);
});

test("searchQuerySchema validates module, dates, and pagination bounds", () => {
  const valid = searchQuerySchema.safeParse({
    q: "postgres",
    module: "learning",
    status: "in_progress",
    dateFrom: "2026-11-01",
    dateTo: "2026-12-01",
    limit: "15",
    offset: "0",
  });
  assert.equal(valid.success, true);

  const invalidDateOrder = searchQuerySchema.safeParse({
    q: "postgres",
    dateFrom: "2026-12-05",
    dateTo: "2026-12-01",
  });
  assert.equal(invalidDateOrder.success, false);

  const emptyQuery = searchQuerySchema.safeParse({ q: "   " });
  assert.equal(emptyQuery.success, false);
});
