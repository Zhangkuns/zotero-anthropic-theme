import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
const repo = pkg.config.repo;
const xpiName = pkg.config.xpiName;
const channel = `https://github.com/${repo}/releases/download/updates/update.json`;
const tag = `v${pkg.version}`;
const xpi = resolve(root, "dist", xpiName);
const manifest = JSON.parse(
  await readFile(resolve(root, "dist/addon/manifest.json"), "utf8"),
);
const digest =
  "sha512:" +
  createHash("sha512")
    .update(await readFile(xpi))
    .digest("hex");

const metadata = {
  addons: {
    [pkg.config.addonID]: {
      updates: [
        {
          version: pkg.version,
          update_link: `https://github.com/${repo}/releases/download/${tag}/${xpiName}`,
          update_hash: digest,
          applications: {
            zotero: {
              strict_min_version:
                manifest.applications.zotero.strict_min_version,
              strict_max_version:
                manifest.applications.zotero.strict_max_version,
            },
          },
        },
      ],
    },
  },
};

const update = metadata.addons[pkg.config.addonID].updates[0];
if (
  manifest.name !== pkg.config.addonName ||
  manifest.version !== pkg.version ||
  manifest.applications.zotero.id !== pkg.config.addonID ||
  manifest.applications.zotero.update_url !== channel ||
  update?.version !== pkg.version ||
  update?.update_hash !== digest ||
  update?.update_link !==
    `https://github.com/${repo}/releases/download/${tag}/${xpiName}`
) {
  throw new Error(
    "Build identity, update channel, version, link or checksum is invalid. Run npm run build first.",
  );
}

const output = resolve(root, "dist/update.json");
await writeFile(output, JSON.stringify(metadata, null, 2) + "\n", "utf8");

const notes = resolve(root, "dist/release-notes.md");
await writeFile(
  notes,
  `Anthropic Theme for Zotero ${pkg.version}\n\n` +
    "- Fixes transparent background bleed-through on lightweight HTML snapshots in Zotero Reader (especially on macOS dark mode) by painting Zotero's injected `--background-color` / `--text-color` canvas on `about:srcdoc` and `#split-view`.\n" +
    "- Fixes automatic Anthropic Slate activation when Zotero's default `reader.darkTheme` is set to `\"dark\"`.\n" +
    "- Continues to apply exact official Anthropic Ivory (`#faf9f5` / `#141413`) and Slate (`#141413` / `#e8e6dc`) design tokens across Zotero 7/8/10+.\n",
  "utf8",
);

console.log(
  JSON.stringify({ repo, tag, pluginId: pkg.config.addonID, channel, digest }),
);

if (!process.argv.includes("--publish")) process.exit(0);

const run = (args) => {
  const r = spawnSync(args[0], args.slice(1), { cwd: root, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${args[0]} failed: ${r.stderr || r.stdout}`);
  return r.stdout.trim();
};

if (run(["git", "status", "--porcelain"])) {
  throw new Error("Commit the reviewed source before publishing");
}

const commit = run(["git", "rev-parse", "HEAD"]);
run(["gh", "api", `repos/${repo}/commits/${commit}`, "--jq", ".sha"]);

const source = resolve(root, `dist/${pkg.name}-source.zip`);
run(["git", "archive", "--format=zip", "-o", source, "HEAD"]);

const exists = (release) =>
  spawnSync("gh", ["release", "view", release, "--repo", repo], {
    encoding: "utf8",
    stdio: "ignore",
  }).status === 0;

if (exists(tag)) {
  throw new Error(
    `Version release ${tag} already exists. Increase the version rather than replacing it.`,
  );
}

run([
  "gh",
  "release",
  "create",
  tag,
  "--repo",
  repo,
  "--target",
  commit,
  "--title",
  `${pkg.config.addonName} ${pkg.version}`,
  "--notes-file",
  notes,
  xpi,
  source,
]);

if (exists("updates")) {
  run([
    "gh",
    "release",
    "upload",
    "updates",
    output,
    "--repo",
    repo,
    "--clobber",
  ]);
} else {
  run([
    "gh",
    "release",
    "create",
    "updates",
    "--repo",
    repo,
    "--prerelease",
    "--target",
    commit,
    "--title",
    "Plugin update channel",
    "--notes",
    "Mutable update.json for Zotero automatic updates. Versioned XPI releases remain immutable.",
    output,
  ]);
}

console.log("Published versioned XPI and update channel.");
