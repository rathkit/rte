// The reproducible build check (roadmap 7.5, docs/VERIFY.md): builds the packages twice from the committed source, in two fresh
// folders with different names, time zones and locales, packs each package the way it is published, and fails when any
// tarball differs. On a difference it names the files inside the tarballs that differ.
//   node tools/check-reproducible.mjs [<git revision>]   (default HEAD; uncommitted changes are not part of it)
// Needs pnpm, npm and git, and for the script-tag file in the rte-ui tarball the rathkit-pack that tools/pack.ref pins (RTE_PACK); the install prefers the pnpm store and fetches only what is missing from it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const sha = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** Every file under a folder: Map of relative path to sha256, and with `modes` its permission bits. */
export function hashTree(dir, modes = false) {
  const out = new Map();
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.set(relative(dir, p), modes ? `${sha(p)} mode ${(statSync(p).mode & 0o777).toString(8)}` : sha(p));
    }
  };
  walk(dir);
  return out;
}

/** The names whose hashes differ between two maps, with a reason: [name, why]. */
export function differences(a, b) {
  const found = [];
  for (const [name, hash] of a) {
    if (!b.has(name)) found.push([name, "only in the first build"]);
    else if (b.get(name) !== hash) found.push([name, "different content"]);
  }
  for (const name of b.keys()) if (!a.has(name)) found.push([name, "only in the second build"]);
  return found;
}

function build(rev, label, env) {
  const dir = mkdtempSync(join(tmpdir(), `rte-repro-${label}-`));
  const run = (cmd, args, cwd = dir) => execFileSync(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", env: { ...process.env, NX_DAEMON: "false", NX_NO_CLOUD: "true", ...env } });
  // No shell: the revision and the paths are passed as arguments, and a revision cannot be taken for an option.
  const archive = join(dir, ".source.tar");
  execFileSync("git", ["-C", root, "archive", `--output=${archive}`, "--end-of-options", rev]);
  execFileSync("tar", ["-xf", archive, "-C", dir]);
  rmSync(archive);
  run("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"]);
  run("pnpm", ["exec", "nx", "run-many", "-t", "build", "--skip-nx-cache"]);
  // The script-tag file of rte-ui is made with the pinned minifier (RTE_PACK, tools/pack.ref), after the build, as in a release.
  if (process.env.RTE_PACK) run("node", ["tools/build-standalone.mjs"]);
  else if (process.env.CI) throw new Error("CI is set but RTE_PACK is not: the script-tag file is part of the rte-ui tarball. Set RTE_PACK to the rkp pinned in tools/pack.ref.");
  const packed = join(dir, ".packed");
  mkdirSync(packed);
  for (const pkg of readdirSync(join(dir, "packages")).sort()) {
    run("npm", ["pack", "--ignore-scripts", "--pack-destination", packed], join(dir, "packages", pkg));
  }
  return { dir, packed };
}

if (import.meta.main) {
  const rev = process.argv[2] ?? "HEAD";
  const started = Date.now();
  // Both with the usual file mask (022), as the release workflow has: npm keeps the permission bits of the built files in the tarball,
  // so a build made with another mask (077 gives 0600 files) differs in those bits and only there. Child processes inherit it.
  process.umask(0o022);
  const a = build(rev, "a", { TZ: "UTC", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" });
  const b = build(rev, "second-build", { TZ: "Pacific/Kiritimati", LANG: "de_DE.UTF-8", LC_ALL: "de_DE.UTF-8" });
  const ta = hashTree(a.packed);
  const tb = hashTree(b.packed);
  const diff = differences(ta, tb);
  for (const [name, hash] of ta) console.log(`${hash}  ${name}`);
  if (diff.length) {
    console.error(`reproducible: the two builds of ${rev} differ:`);
    for (const [name, why] of diff) {
      console.error(`  ${name}: ${why}`);
      if (why !== "different content") continue;
      // Which files inside the tarball differ.
      const unpack = (from, to) => { mkdirSync(to, { recursive: true }); execFileSync("tar", ["-xzf", join(from, name), "-C", to]); return hashTree(to, true); };
      for (const [file, reason] of differences(unpack(a.packed, join(a.dir, ".x", name)), unpack(b.packed, join(b.dir, ".x", name)))) console.error(`    ${file}: ${reason}`);
    }
  } else {
    console.log(`reproducible: ${ta.size} tarballs of ${rev} are byte for byte the same in two builds (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  rmSync(a.dir, { recursive: true, force: true });
  rmSync(b.dir, { recursive: true, force: true });
  process.exit(diff.length ? 1 : 0);
}
