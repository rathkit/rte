// Prepares an empty folder for the fresh-agent test: the editor's packages installed with pnpm, and TASK.md.
//   node tools/agent-test/prepare.mjs <empty dir> [--version X]
// Without --version the packages are packed from this repository (build first); with it they come from the registry.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const at = args.indexOf("--version");
const version = at >= 0 ? args.splice(at, 2)[1] : undefined;
const stop = (message) => { console.error(`prepare: ${message}`); process.exit(2); };
if (!args[0] || (at >= 0 && !version)) stop("usage: prepare.mjs <empty dir> [--version X]");
const dir = resolve(args[0]);
if (!relative(root, dir).startsWith("..")) stop("the folder must be outside the repository, so the agent cannot read it");
if (existsSync(dir) && readdirSync(dir).length > 0) stop(`${dir} is not empty`);
mkdirSync(dir, { recursive: true });

const run = (cmd, argv, cwd) => execFileSync(cmd, argv, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const dependencies = {};
for (const folder of readdirSync(join(root, "packages")).sort()) {
  const pkgDir = join(root, "packages", folder);
  if (!existsSync(join(pkgDir, "package.json"))) continue;
  const { name } = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
  if (version) {
    // A package that has no such version (a new one) is left out.
    try { run("pnpm", ["view", `${name}@${version}`, "version"], dir); } catch { continue; }
    dependencies[name] = version;
  } else {
    const out = run("pnpm", ["pack", "--pack-destination", join(dir, ".packages")], pkgDir);
    const tarball = out.split("\n").map((l) => l.trim()).findLast((l) => l.endsWith(".tgz"));
    if (!tarball) stop(`pnpm pack of ${name} named no tarball`);
    dependencies[name] = `file:.packages/${tarball.split("/").pop()}`;
  }
}
if (Object.keys(dependencies).length === 0) stop(`no package has version ${version}`);
writeFileSync(join(dir, "package.json"), `${JSON.stringify({ name: "agent-test", private: true, type: "module", dependencies }, null, 2)}\n`);
run("pnpm", ["install", "--ignore-scripts", "--ignore-workspace", "--config.auto-install-peers=false"], dir);
copyFileSync(join(root, "tools/agent-test/TASK.md"), join(dir, "TASK.md"));
console.log(`prepared ${dir} with ${Object.keys(dependencies).length} packages (${version ?? "this repository"})`);
