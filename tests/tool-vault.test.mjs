import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const srcRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src"
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const basePath = path.join(srcRoot, specifier.slice(2));
      const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.tsx`,
        path.join(basePath, "index.ts"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  extractHostnameFromUrl,
  filterToolVaultItems,
  inferToolVaultKind,
  inferToolVaultPricing,
  normalizeOptionalUrl,
  parseToolVaultTags,
} = await import("@/lib/utils/tool-vault");
const {
  createToolVaultItemSchema,
  updateToolVaultItemSchema,
} = await import("@/lib/validations/tool-vault");

test("normalizeOptionalUrl auto-prepends https:// for bare domains and preserves empty as null", () => {
  assert.equal(normalizeOptionalUrl(""), null);
  assert.equal(normalizeOptionalUrl("   "), null);
  assert.equal(
    normalizeOptionalUrl("github.com/org/omniwise"),
    "https://github.com/org/omniwise"
  );
  assert.equal(
    normalizeOptionalUrl("https://wisestudio.ai"),
    "https://wisestudio.ai"
  );
  assert.equal(
    extractHostnameFromUrl("https://www.github.com/org/omniwise"),
    "github.com"
  );
});

test("inferToolVaultKind and inferToolVaultPricing classify repos, channels, AI models, and open-source tools", () => {
  assert.equal(
    inferToolVaultKind({
      name: "Omniwise",
      description: "Open-source GitHub repo which helps to clone your voice",
    }),
    "github_repo"
  );
  assert.equal(
    inferToolVaultPricing({
      description: "Open-source GitHub repo which helps to clone your voice",
    }),
    "open_source"
  );
  assert.equal(
    inferToolVaultKind({
      url: "youtube.com/@fireship",
      name: "Fireship",
      description: "Fast dev explainers",
    }),
    "channel"
  );
  assert.equal(
    inferToolVaultKind({
      url: "npmjs.com/package/zod",
      name: "Zod",
      description: "Schema validation",
    }),
    "library"
  );
});

test("createToolVaultItemSchema requires only name and description while keeping all other fields optional", () => {
  const minimal = createToolVaultItemSchema.safeParse({
    name: "Omniwise",
    description: "Open-source voice cloning GitHub repo",
  });
  assert.equal(minimal.success, true);
  if (minimal.success) {
    assert.equal(minimal.data.url, null);
    assert.deepEqual(minimal.data.tags, []);
    assert.equal(minimal.data.tryStatus, "saved");
    assert.equal(minimal.data.isFavorite, false);
  }

  const rich = createToolVaultItemSchema.safeParse({
    name: "Wise Studio",
    description: "AI voice & studio platform",
    url: "wisestudio.example.com",
    useCases: "Hindi & English voiceover generation",
    discoveredFrom: "YouTube",
    tags: "#Voice-AI, TTS, voice-ai",
    pricing: "freemium",
    isFavorite: true,
  });
  assert.equal(rich.success, true);
  if (rich.success) {
    assert.equal(rich.data.url, "https://wisestudio.example.com");
    assert.deepEqual(rich.data.tags, ["voice-ai", "tts"]);
  }

  assert.equal(
    createToolVaultItemSchema.safeParse({ name: "", description: "Missing name" })
      .success,
    false
  );
  assert.equal(
    updateToolVaultItemSchema.safeParse({ id: "v-1", isFavorite: true }).success,
    true
  );
  assert.deepEqual(parseToolVaultTags("#React, NextJS, react"), [
    "react",
    "nextjs",
  ]);
});

test("filterToolVaultItems searches across name, description, use cases, tags, URL, and filters by kind/favorites", () => {
  const sample = [
    {
      id: "1",
      userId: "u1",
      domainId: "d1",
      categoryId: null,
      name: "Omniwise",
      description: "Open-source GitHub repo to clone your voice",
      resourceKind: "github_repo",
      url: "https://github.com/example/omniwise",
      useCases: "Podcast narration and voice cloning",
      discoveredFrom: "GitHub Trending",
      pricing: "open_source",
      tags: ["voice-ai", "python"],
      tryStatus: "saved",
      isFavorite: true,
      createdAt: "2026-12-12T10:00:00Z",
      updatedAt: "2026-12-12T10:00:00Z",
    },
    {
      id: "2",
      userId: "u1",
      domainId: null,
      categoryId: null,
      name: "Fireship",
      description: "High-density developer news and tutorials",
      resourceKind: "channel",
      url: "https://youtube.com/@fireship",
      useCases: "Quick 100-second tech stack overviews",
      discoveredFrom: "YouTube",
      pricing: "free",
      tags: ["youtube", "webdev"],
      tryStatus: "using",
      isFavorite: false,
      createdAt: "2026-12-12T11:00:00Z",
      updatedAt: "2026-12-12T11:00:00Z",
    },
  ];

  assert.equal(
    filterToolVaultItems(sample, { query: "podcast narration" }).length,
    1
  );
  assert.equal(
    filterToolVaultItems(sample, { kind: "channel" })[0]?.name,
    "Fireship"
  );
  assert.equal(
    filterToolVaultItems(sample, { favoritesOnly: true })[0]?.name,
    "Omniwise"
  );
  assert.equal(
    filterToolVaultItems(sample, { tag: "python" })[0]?.name,
    "Omniwise"
  );
});
