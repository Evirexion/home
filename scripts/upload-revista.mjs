// Uploads magazine page images to Cloudflare KV during the Cloudflare build.
//
// Runs as `prebuild` (opennextjs-cloudflare build calls `npm run build`). Only
// does anything inside Cloudflare Workers Builds (WORKERS_CI=1), where wrangler
// is already authenticated. For each revista-upload/revista-<edición>.json in
// the repo it checks whether the edition's last page is already in KV and, if
// not, uploads the whole file with `wrangler kv bulk put`. Editions already in
// KV are skipped, so normal deploys don't rewrite anything.
//
// If an upload fails the build fails on purpose: better to keep the previous
// edition online than to publish one with missing pages.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DIR = "revista-upload";

if (process.env.WORKERS_CI !== "1") {
  console.log("[revista] Not a Cloudflare build: skipping KV upload.");
  process.exit(0);
}
if (!existsSync(DIR)) process.exit(0);

const wrangler = (args) =>
  execFileSync("npx", ["wrangler", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

for (const file of readdirSync(DIR).filter((f) => /^revista-.+\.json$/.test(f)).sort()) {
  const full = path.join(DIR, file);
  const entries = JSON.parse(readFileSync(full, "utf8"));
  if (!Array.isArray(entries) || entries.length === 0) continue;
  const lastKey = entries[entries.length - 1].key;

  let present = false;
  try {
    const value = wrangler(["kv", "key", "get", lastKey, "--binding", "PRICES_KV", "--remote"]);
    present = value.trim().length > 0 && !/not found/i.test(value);
  } catch {
    present = false;
  }
  if (present) {
    console.log(`[revista] ${file}: already in KV (${lastKey}), skipping.`);
    continue;
  }

  console.log(`[revista] ${file}: uploading ${entries.length} pages to KV…`);
  execFileSync("npx", ["wrangler", "kv", "bulk", "put", full, "--binding", "PRICES_KV", "--remote"], {
    stdio: "inherit",
  });
  console.log(`[revista] ${file}: done.`);
}
