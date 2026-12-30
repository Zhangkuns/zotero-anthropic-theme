import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));

// 1. Check JS syntax of bootstrap.js and tools
for (const rel of [
  "addon/bootstrap.js",
  "tools/build.mjs",
  "tools/publish-update.mjs",
]) {
  const res = spawnSync(process.execPath, ["--check", resolve(root, rel)], {
    encoding: "utf8",
  });
  assert.equal(res.status, 0, `Syntax check failed for ${rel}: ${res.stderr}`);
}

// 2. Verify built manifest.json
const manifest = JSON.parse(
  await readFile(resolve(root, "dist/addon/manifest.json"), "utf8"),
);
assert.equal(manifest.manifest_version, 2);
assert.equal(manifest.name, pkg.config.addonName);
assert.equal(manifest.version, pkg.version);
assert.equal(manifest.applications.zotero.id, pkg.config.addonID);
assert.equal(
  manifest.applications.zotero.update_url,
  `https://github.com/${pkg.config.repo}/releases/download/updates/update.json`,
);

// 3. Verify exact Anthropic design tokens are present in theme.css
const css = await readFile(resolve(root, "dist/addon/content/theme.css"), "utf8");
for (const token of [
  "#faf9f5",
  "#f5f4ed",
  "#e8e6dc",
  "#dedcd1",
  "#c2c0b6",
  "#5e5d59",
  "#3d3d3a",
  "#30302e",
  "#262624",
  "#1f1e1d",
  "#141413",
  "#d97757",
]) {
  assert.ok(css.includes(token), `Missing official Anthropic token ${token}`);
}
assert.ok(
  css.includes('@-moz-document url("about:srcdoc")') &&
    css.includes("background-color: var(--background-color);"),
  "Missing about:srcdoc snapshot canvas background fallback in theme.css",
);
assert.ok(
  css.includes('@-moz-document url-prefix("resource://zotero/reader/")') &&
    css.includes("#split-view"),
  "Missing reader #split-view background fallback in theme.css",
);

// 4. Verify XPI archive contents
const xpi = resolve(root, "dist", pkg.config.xpiName);
const listRes = spawnSync("unzip", ["-l", xpi], { encoding: "utf8" });
assert.equal(listRes.status, 0, `unzip -l failed: ${listRes.stderr}`);
for (const entry of [
  "manifest.json",
  "chrome.manifest",
  "bootstrap.js",
  "content/theme.css",
  "content/icons/icon48.png",
  "content/icons/icon96.png",
  "LICENSE",
]) {
  assert.ok(listRes.stdout.includes(entry), `Missing ${entry} in XPI archive`);
}

// 5. Dry-run publish-update.mjs and validate update.json
const pubRes = spawnSync(
  process.execPath,
  [resolve(root, "tools/publish-update.mjs")],
  { cwd: root, encoding: "utf8" },
);
assert.equal(pubRes.status, 0, `publish-update dry-run failed: ${pubRes.stderr}`);

const updateJson = JSON.parse(
  await readFile(resolve(root, "dist/update.json"), "utf8"),
);
const entry = updateJson.addons?.[pkg.config.addonID]?.updates?.[0];
assert.ok(entry, "Missing addon update entry in update.json");
assert.equal(entry.version, pkg.version);
assert.match(entry.update_hash, /^sha512:[0-9a-f]{128}$/);
assert.equal(
  entry.update_link,
  `https://github.com/${pkg.config.repo}/releases/download/v${pkg.version}/${pkg.config.xpiName}`,
);

console.log("All verification checks passed.");
