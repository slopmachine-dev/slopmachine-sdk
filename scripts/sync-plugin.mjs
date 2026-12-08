// Keeps the Antigravity plugin in plugins/slopmachine in step with the repo:
// copies skills/slopmachine into the plugin (the plugin installer refuses
// symlinks that leave the plugin folder) and sets the plugin version to the
// @slopmachine/core version. `--check` fails instead of writing, for CI.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");

const sourceSkill = path.join(root, "skills/slopmachine");
const pluginRoot = path.join(root, "plugins/slopmachine");
const pluginSkill = path.join(pluginRoot, "skills/slopmachine");
const manifestPath = path.join(pluginRoot, ".antigravity-plugin/plugin.json");

function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, base);
    return [path.relative(base, full)];
  });
}

const problems = [];

const sourceFiles = listFiles(sourceSkill).sort();
const pluginFiles = listFiles(pluginSkill).sort();
for (const file of pluginFiles) {
  if (!sourceFiles.includes(file))
    problems.push(`stale plugin skill file: ${file}`);
}
for (const file of sourceFiles) {
  const from = path.join(sourceSkill, file);
  const to = path.join(pluginSkill, file);
  if (
    !fs.existsSync(to) ||
    !fs.readFileSync(from).equals(fs.readFileSync(to))
  ) {
    problems.push(`plugin skill out of date: ${file}`);
  }
}

const coreVersion = JSON.parse(
  fs.readFileSync(path.join(root, "packages/core/package.json"), "utf8"),
).version;
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.version !== coreVersion) {
  problems.push(
    `plugin version ${manifest.version} != @slopmachine/core ${coreVersion}`,
  );
}

if (problems.length === 0) {
  console.log("Antigravity plugin is in sync.");
  process.exit(0);
}

if (check) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  console.error("Run `npm run sync-plugin` and commit the result.");
  process.exit(1);
}

fs.rmSync(pluginSkill, { recursive: true, force: true });
fs.cpSync(sourceSkill, pluginSkill, { recursive: true });
manifest.version = coreVersion;
fs.writeFileSync(
  manifestPath,
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8",
);
console.log(
  `Synced Antigravity plugin (skill copied, version ${coreVersion}).`,
);
