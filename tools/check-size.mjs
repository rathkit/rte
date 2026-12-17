// Fails if a package's built JavaScript is over its gzip budget, entry point by entry point.
// A package opts in with  "rathkit": { "budgets": [{ "name", "entry", "gzipKB", "plugin": true }] }  in its package.json.
//  - A core entry is measured over every file reachable from it, so what it does not import costs nothing.
//  - A plugin entry is measured as what it adds to the core: its own files (and nothing else) unless a minifier is given.
// Two measures, both always taken when they can be. The upper bound gzips each built file on its own and sums them, and the budget
// ("gzipKB") is its required ceiling. With RTE_PACK set to the path of the rathkit-pack binary that tools/pack.ref pins (any other
// version is refused), each entry is also bundled and minified, which is closer to what a person downloads; that figure is held to
// the optional "minGzipKB" of the budget, and to its own recorded sizes in tools/size-baseline.json ("minified"). In CI (CI is set)
// the minified check is required, so a missing RTE_PACK fails; elsewhere it is skipped with a note.
// Besides the budget (a ceiling with room under it), each entry is held to the size recorded in tools/size-baseline.json plus a stated margin,
// so growth that stays under the ceiling is still seen. An approved increase is recorded, with its reason, by
//   pnpm check:size --record "why the size grows"      (rewrites the baseline for each measure this run took and appends what changed to its history)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { baselineProblems, packVersionProblem, parsePackRef, recorded } from "./size-baseline.mjs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const pack = process.env.RTE_PACK;
const packRef = parsePackRef(readFileSync(new URL("./pack.ref", import.meta.url), "utf8"));
const gz = (data) => gzipSync(data, { level: 9 }).length;
const IMPORT = /(?:import|export)\s[^;]*?from\s*["'](\.[^"']+)["']|import\s*["'](\.[^"']+)["']/g;

function reachable(entry) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) visit(resolve(dirname(file), m[1] ?? m[2]));
  };
  visit(entry);
  return [...seen];
}

const BARE = /(?:import|export)\s[^;]*?from\s*["']([^."'/][^"']*)["']|import\s*["']([^."'/][^"']*)["']/g;

/** Packages a built entry imports by name (its peers). They are left out of its size: the app already has them. */
function externalsOf(entryFile) {
  const names = new Set();
  for (const file of reachable(entryFile)) for (const m of readFileSync(file, "utf8").matchAll(BARE)) names.add(m[1] ?? m[2]);
  return [...names].flatMap((n) => ["--external", n]);
}

function minified(entryFile) {
  const dir = mkdtempSync(join(tmpdir(), "rte-size-"));
  try {
    const out = join(dir, "out.mjs");
    execFileSync(pack, ["bundle", entryFile, "--outfile", out, "--minify", ...externalsOf(entryFile)], { stdio: ["ignore", "ignore", "pipe"] });
    return gz(readFileSync(out));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const baselineFile = new URL("./size-baseline.json", import.meta.url);
const baseline = JSON.parse(readFileSync(baselineFile, "utf8"));
const recordIndex = process.argv.indexOf("--record");
const reason = recordIndex >= 0 ? process.argv[recordIndex + 1] : undefined;
if (recordIndex >= 0 && (!reason || reason.startsWith("--"))) { console.error('--record needs the reason: pnpm check:size --record "why the size grows"'); process.exit(2); }
const measuredBytes = {};
const minifiedBytes = {};
let failed = false;
if (pack) {
  const problem = packVersionProblem(execFileSync(pack, ["--version"], { encoding: "utf8" }), packRef);
  if (problem) { console.error(`size: ${problem}`); process.exit(1); }
} else if (process.env.CI) {
  console.error("size: CI is set but RTE_PACK is not: the minified check is required here. Set RTE_PACK to the rkp pinned in tools/pack.ref.");
  process.exit(1);
} else console.log(`size: minified check skipped (RTE_PACK is not set; it would use rathkit-pack ${packRef.version}, pinned in tools/pack.ref)`);
for (const name of readdirSync("packages")) {
  const root = join("packages", name);
  const meta = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const budgets = meta.rathkit?.budgets;
  if (!budgets) continue;
  const dist = resolve(root, "dist");
  const core = resolve(dist, "index.js");
  const coreFiles = new Set(reachable(core));
  for (const b of budgets) {
    const entry = resolve(root, b.entry);
    // Upper bound without a minifier: this entry's files, minus the core's when it is a plugin.
    const files = reachable(entry).filter((f) => !b.plugin || !coreFiles.has(f));
    const upper = files.reduce((sum, f) => sum + gz(readFileSync(f)), 0);
    measuredBytes[`${meta.name} ${b.name}`] = upper;
    const overUpper = upper / 1024 > b.gzipKB;
    let line = `size: ${meta.name} ${b.name}: ${(upper / 1024).toFixed(1)} KB gzipped of ${b.gzipKB} KB (upper bound, each file gzipped alone)${overUpper ? " OVER BUDGET" : ""}`;
    if (overUpper) failed = true;
    if (pack) {
      let min;
      if (b.plugin) {
        const tmp = mkdtempSync(join(tmpdir(), "rte-both-"));
        const both = join(tmp, "both.mjs");
        writeFileSync(both, `export * from ${JSON.stringify(core)};\nexport * from ${JSON.stringify(entry)};\n`);
        try { min = minified(both) - minified(core); } finally { rmSync(tmp, { recursive: true, force: true }); }
      } else min = minified(entry);
      minifiedBytes[`${meta.name} ${b.name}`] = min;
      const overMin = b.minGzipKB !== undefined && min / 1024 > b.minGzipKB;
      line += `; minified ${(min / 1024).toFixed(1)} KB${b.minGzipKB !== undefined ? ` of ${b.minGzipKB} KB` : ""}${overMin ? " OVER BUDGET" : ""}`;
      if (overMin) failed = true;
    }
    console.log(line);
  }
}
if (pack) console.log(`size: minifier ${pack} (rkp ${packRef.version}, as tools/pack.ref pins)`);
const date = new Date().toISOString().slice(0, 10);
if (reason) {
  let next = recorded(baseline, measuredBytes, reason, date);
  if (pack) next = recorded(next, minifiedBytes, reason, date, "minified", packRef.version);
  writeFileSync(baselineFile, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`size: baseline recorded (${next.history.length - baseline.history.length} change${next.history.length - baseline.history.length === 1 ? "" : "s"}${pack ? "" : ", upper bound only: set RTE_PACK to record the minified sizes too"}): ${reason}`);
} else {
  for (const problem of baselineProblems(baseline, measuredBytes)) { console.log(`size: ${problem}`); failed = true; }
  if (pack) {
    if (baseline.minified?.pack !== packRef.version) { console.log(`size: the minified sizes were recorded with rathkit-pack ${baseline.minified?.pack}, not ${packRef.version}: run  RTE_PACK=... pnpm check:size --record "pack ${packRef.version}"`); failed = true; }
    for (const problem of baselineProblems(baseline, minifiedBytes, "minified")) { console.log(`size: ${problem}`); failed = true; }
  }
}
process.exit(failed ? 1 : 0);
