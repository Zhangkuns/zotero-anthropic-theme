import {
  cp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
const distDir = resolve(root, "dist");
const stageDir = resolve(distDir, "addon");
const xpiPath = resolve(distDir, pkg.config.xpiName);

const updateURL =
  process.env.ZOTERO_ANTHROPIC_THEME_UPDATE_URL ||
  `https://github.com/${pkg.config.repo}/releases/download/updates/update.json`;

await rm(distDir, { recursive: true, force: true });
await mkdir(stageDir, { recursive: true });
await cp(resolve(root, "addon"), stageDir, { recursive: true });

const replacements = {
  __addonName__: pkg.config.addonName,
  __addonID__: pkg.config.addonID,
  __buildVersion__: pkg.version,
  __description__: pkg.description,
  __homepage__: pkg.homepage,
  __author__: pkg.author,
  __updateURL__: updateURL,
};

const manifestPath = resolve(stageDir, "manifest.json");
let manifestRaw = await readFile(manifestPath, "utf8");
for (const [token, value] of Object.entries(replacements)) {
  manifestRaw = manifestRaw.replaceAll(token, value);
}
if (/__[a-zA-Z0-9]+__/.test(manifestRaw)) {
  throw new Error(`Unresolved template placeholder in manifest.json:\n${manifestRaw}`);
}
// Validate JSON formatting
const manifest = JSON.parse(manifestRaw);
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

// Include LICENSE inside the XPI
await cp(resolve(root, "LICENSE"), resolve(stageDir, "LICENSE"));

// Create deterministic-friendly XPI archive (zip)
const zipResult = spawnSync("zip", ["-r", "-q", xpiPath, "."], {
  cwd: stageDir,
  encoding: "utf8",
});
if (zipResult.status !== 0) {
  throw new Error(`zip failed: ${zipResult.stderr || zipResult.stdout}`);
}

console.log(
  JSON.stringify(
    {
      built: xpiPath,
      version: pkg.version,
      addonID: pkg.config.addonID,
      updateURL,
    },
    null,
    2,
  ),
);
