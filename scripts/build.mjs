import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("dist/action", { recursive: true });
mkdirSync("dist/cli", { recursive: true });
mkdirSync("dist/core", { recursive: true });

const ESM_REQUIRE_SHIM =
  'import { createRequire as __prTruceCreateRequire } from "node:module"; const require = __prTruceCreateRequire(import.meta.url);';

await Promise.all([
  build({
    entryPoints: ["src/action/index.ts"],
    outfile: "dist/action/index.js",
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    mainFields: ["module", "main"],
    sourcemap: false,
    banner: {
      js: `// pr-truce GitHub Action bundle\n${ESM_REQUIRE_SHIM}`,
    },
  }),
  build({
    entryPoints: ["src/cli/index.ts"],
    outfile: "dist/cli/index.js",
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    mainFields: ["module", "main"],
    sourcemap: false,
    banner: {
      js: `#!/usr/bin/env node\n${ESM_REQUIRE_SHIM}`,
    },
  }),
  build({
    entryPoints: ["src/core/index.ts"],
    outfile: "dist/core/index.js",
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    mainFields: ["module", "main"],
    sourcemap: false,
    banner: {
      js: ESM_REQUIRE_SHIM,
    },
  }),
  build({
    entryPoints: ["src/core/playground.ts"],
    outfile: "docs/playground-engine.js",
    bundle: true,
    platform: "browser",
    target: "es2022",
    format: "iife",
    globalName: "PrTruceCore",
    minify: true,
    sourcemap: false,
  }),
]);

console.log(
  "Built dist/action/index.js, dist/cli/index.js, dist/core/index.js, docs/playground-engine.js",
);
