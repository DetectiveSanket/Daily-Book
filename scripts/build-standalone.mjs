import { spawnSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const nextBin = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");

const buildResult = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: rootDir,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    BUILD_STANDALONE: "true",
  },
});

if (buildResult.status !== 0) {
  process.exit(buildResult.status ?? 1);
}

const standaloneDir = path.join(rootDir, ".next", "standalone");
const publicSrc = path.join(rootDir, "public");
const staticSrc = path.join(rootDir, ".next", "static");

if (existsSync(standaloneDir)) {
  if (existsSync(publicSrc)) {
    cpSync(publicSrc, path.join(standaloneDir, "public"), { recursive: true });
  }
  if (existsSync(staticSrc)) {
    cpSync(staticSrc, path.join(standaloneDir, ".next", "static"), {
      recursive: true,
    });
  }
  console.log(
    "✓ Standalone bundle ready at .next/standalone (run with: npm run start:standalone)"
  );
}
