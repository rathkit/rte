// The script-tag build (roadmap 4.3, docs/SCRIPT-TAG.md): the editor, the toolbar element and the styled interface as ONE classic script, for a
// page with no bundler: <script src=".../standalone.js"></script> registers <rte-editor>, <rte-toolbar> and <rte-ui>. It is made with
// rathkit-pack, the one pinned in tools/pack.ref, from the built packages, and written into the rte-ui package (dist/standalone.js) with the
// hashes a page needs to pin it (dist/standalone.integrity.json), so it is in the tarball that is published and from there on every
// npm CDN serves it.
//   RTE_PACK=<the pinned rkp> node tools/build-standalone.mjs      (pnpm build first)
//   node tools/build-standalone.mjs --check                        the file is there, its record matches it, and it is inside its size budget
// The budget is the `standalone` entry of `rathkit.budgets` in packages/rte-ui/package.json (tools/check-size.mjs prints it too).
// Without RTE_PACK it is skipped with a note; in CI (CI is set) a missing RTE_PACK fails, so a release cannot go out without the file.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const FILE = "dist/standalone.js";
const INTEGRITY = "dist/standalone.integrity.json";
/** The built files the single file is made from, relative to the repository. */
const PARTS = ["packages/rte-element/dist/define.js", "packages/rte-ui/dist/element-define.js"];

/** The hashes of the file's bytes: `sri` is the value of an `integrity` attribute. */
export function hashes(bytes) {
  return {
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    sri: `sha384-${createHash("sha384").update(bytes).digest("base64")}`,
  };
}

/** What is wrong with a bundle as a classic script that stands alone: no import or export, no dynamic import, no source map, nothing left to load. */
export function scriptProblems(code) {
  const problems = [];
  if (/\bimport\s*\(/.test(code)) problems.push("it loads another file with import()");
  if (/^\s*(import|export)\s[^(]/m.test(code)) problems.push("it has an import or export statement, so it is a module, not a classic script");
  if (/sourceMappingURL/.test(code)) problems.push("it points at a source map that is not published");
  if (!/^\(\(\)=>\{/.test(code) && !/^\(function/.test(code) && !/^"use strict"|^\(\(/.test(code)) problems.push("it does not start as a function that runs once");
  return problems;
}

/** Builds the file into packages/rte-ui/dist and returns what was written. */
export function buildStandalone(pack, repo = root) {
  const work = mkdtempSync(join(tmpdir(), "rte-standalone-"));
  try {
    for (const part of PARTS) if (!existsSync(join(repo, part))) throw new Error(`${part} is missing: run pnpm build first`);
    const entry = join(work, "entry.mjs");
    writeFileSync(entry, `${PARTS.map((p) => `import ${JSON.stringify(join(repo, p))};`).join("\n")}\n`);
    const out = join(work, "standalone.js");
    execFileSync(pack, ["bundle", entry, "--outfile", out, "--format", "iife", "--minify"], { stdio: ["ignore", "ignore", "pipe"], cwd: repo });
    const bytes = readFileSync(out);
    const problems = scriptProblems(bytes.toString("utf8"));
    if (problems.length > 0) throw new Error(`the bundle is not a standalone script: ${problems.join("; ")}`);
    const target = join(repo, "packages/rte-ui", FILE);
    writeFileSync(target, bytes);
    const info = { file: "standalone.js", ...hashes(bytes) };
    writeFileSync(join(repo, "packages/rte-ui", INTEGRITY), `${JSON.stringify(info, null, 2)}\n`);
    return info;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** What is wrong with the file and its integrity record as they are on disk: missing, or a hash that is not the file's. */
export function verifyStandalone(repo = root) {
  const dir = join(repo, "packages/rte-ui");
  if (!existsSync(join(dir, FILE)) || !existsSync(join(dir, INTEGRITY))) return [`packages/rte-ui/${FILE} or its integrity file is missing: run node tools/build-standalone.mjs with RTE_PACK set`];
  const bytes = readFileSync(join(dir, FILE));
  const info = JSON.parse(readFileSync(join(dir, INTEGRITY), "utf8"));
  const now = hashes(bytes);
  const problems = scriptProblems(bytes.toString("utf8")).map((p) => `standalone.js: ${p}`);
  for (const key of ["bytes", "sha256", "sri"]) if (info[key] !== now[key]) problems.push(`standalone.integrity.json says ${key} ${info[key]}, the file's is ${now[key]}`);
  const budget = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).rathkit?.budgets?.find((b) => b.standalone)?.gzipKB;
  if (typeof budget !== "number") problems.push("packages/rte-ui/package.json has no budget with \"standalone\": true in rathkit.budgets");
  else if (gzipSync(bytes, { level: 9 }).length / 1024 > budget) problems.push(`standalone.js is ${(gzipSync(bytes, { level: 9 }).length / 1024).toFixed(1)} KB gzipped, over its budget of ${budget} KB`);
  return problems;
}

if (import.meta.main && process.argv.includes("--check")) {
  if (!process.env.RTE_PACK && !process.env.CI) console.log("standalone: check skipped (RTE_PACK is not set, so the file was not built)");
  else {
    const problems = verifyStandalone();
    for (const p of problems) console.error(`standalone: ${p}`);
    if (problems.length > 0) process.exit(1);
    const bytes = readFileSync(join(root, "packages/rte-ui", FILE));
    console.log(`standalone: ok (${(gzipSync(bytes, { level: 9 }).length / 1024).toFixed(1)} KB gzipped, ${bytes.length} bytes, ${hashes(bytes).sri})`);
  }
} else if (import.meta.main) {
  const pack = process.env.RTE_PACK;
  if (!pack) {
    if (process.env.CI) {
      console.error("standalone: CI is set but RTE_PACK is not: the script-tag build is required here. Set RTE_PACK to the rkp pinned in tools/pack.ref.");
      process.exit(1);
    }
    console.log("standalone: skipped (RTE_PACK is not set; it would use the rathkit-pack pinned in tools/pack.ref)");
  } else {
    const info = buildStandalone(pack);
    console.log(`standalone: packages/rte-ui/${FILE}: ${info.bytes} bytes, ${info.sri}`);
  }
}
