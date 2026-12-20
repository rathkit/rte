// Fails if a package's built JavaScript is over its gzip budget, entry point by entry point.
// A package opts in with  "rathkit": { "budgets": [{ "name", "entry", "gzipKB", "plugin": true }] }  in its package.json.
//  - A core entry is measured over every file reachable from it, so what it does not import costs nothing.
//  - A plugin entry is measured as what it adds to the core: its own files (and nothing else) unless a minifier is given.
//  - A part an entry loads on first use (`import("./findbar.js")`) is measured too, so it cannot drop out of every budget. An entry
//    with such parts reports three sizes: the total, the first paint (what loads with the entry, by static imports) and the lazy
//    parts. The budget may cap them ("firstPaintKB", "lazyKB", and "minFirstPaintGzipKB" for the minified first paint) and names the
//    files that must stay lazy ("lazy": ["dist/findbar.js"]): one that a static import reaches again fails the check. The minified
//    figures come from a bundle with code splitting, where each import() target is a chunk of its own.
// Two measures, both always taken when they can be. The upper bound gzips each built file on its own and sums them, and the budget
// ("gzipKB") is its required ceiling. With RTE_PACK set to the path of the rathkit-pack binary that tools/pack.ref pins (any other
// version is refused), each entry is also bundled and minified, which is closer to what a person downloads; that figure is held to
// the optional "minGzipKB" of the budget, and to its own recorded sizes in tools/size-baseline.json ("minified"). In CI (CI is set)
// the minified check is required, so a missing RTE_PACK fails; elsewhere it is skipped with a note.
// Besides the budget (a ceiling with room under it), each entry is held to the size recorded in tools/size-baseline.json plus a stated margin,
// so growth that stays under the ceiling is still seen. An approved increase is recorded, with its reason, by
//   pnpm check:size --record "why the size grows"      (rewrites the baseline for each measure this run took and appends what changed to its history)
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gz, minified as minifiedBy, reachable, splitSizes } from "./bundle.mjs";
import { baselineProblems, packVersionProblem, parsePackRef, recorded } from "./size-baseline.mjs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const pack = process.env.RTE_PACK;
const minified = (file) => minifiedBy(pack, file);
const packRef = parsePackRef(readFileSync(new URL("./pack.ref", import.meta.url), "utf8"));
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
    // The script-tag file (tools/build-standalone.mjs) is one made file, not a module graph: its gzipped size against its budget, and not in the
    // baseline, since it exists only where the pinned minifier made it. Where it is not built (no RTE_PACK, outside CI) it is left out with a note.
    if (b.standalone) {
      if (!existsSync(entry)) {
        if (pack || process.env.CI) { console.log(`size: ${meta.name} ${b.name}: ${b.entry} is not built: run node tools/build-standalone.mjs first`); failed = true; }
        else console.log(`size: ${meta.name} ${b.name}: ${b.entry} is not built (RTE_PACK is not set), left out`);
        continue;
      }
      const bytes = gz(readFileSync(entry));
      const over = bytes / 1024 > b.gzipKB;
      if (over) failed = true;
      console.log(`size: ${meta.name} ${b.name}: ${(bytes / 1024).toFixed(1)} KB gzipped of ${b.gzipKB} KB (the file as it is published)${over ? " OVER BUDGET" : ""}`);
      continue;
    }
    // Upper bound without a minifier: this entry's files, minus the core's when it is a plugin.
    const files = reachable(entry).filter((f) => !b.plugin || !coreFiles.has(f));
    const upper = files.reduce((sum, f) => sum + gz(readFileSync(f)), 0);
    const loadedWithEntry = new Set(reachable(entry, { dynamic: false }));
    const lazyOnes = files.filter((f) => !loadedWithEntry.has(f));
    const hasLazy = lazyOnes.length > 0;
    const sizeOf = (list) => list.reduce((sum, f) => sum + gz(readFileSync(f)), 0);
    for (const want of b.lazy ?? []) {
      const file = resolve(root, want);
      if (!files.includes(file)) { console.log(`size: ${meta.name} ${b.name}: ${want} is listed as a lazy part but the entry does not reach it at all`); failed = true; }
      else if (loadedWithEntry.has(file)) { console.log(`size: ${meta.name} ${b.name}: ${want} is listed as a lazy part but a static import loads it with the entry`); failed = true; }
    }
    measuredBytes[`${meta.name} ${b.name}`] = upper;
    if (hasLazy) {
      measuredBytes[`${meta.name} ${b.name} (first paint)`] = sizeOf(files.filter((f) => loadedWithEntry.has(f)));
      measuredBytes[`${meta.name} ${b.name} (lazy parts)`] = sizeOf(lazyOnes);
    }
    const overUpper = upper / 1024 > b.gzipKB;
    let line = `size: ${meta.name} ${b.name}: ${(upper / 1024).toFixed(1)} KB gzipped of ${b.gzipKB} KB (upper bound, each file gzipped alone)${overUpper ? " OVER BUDGET" : ""}`;
    if (overUpper) failed = true;
    if (hasLazy) {
      const first = measuredBytes[`${meta.name} ${b.name} (first paint)`];
      const lazy = measuredBytes[`${meta.name} ${b.name} (lazy parts)`];
      const overFirst = b.firstPaintKB !== undefined && first / 1024 > b.firstPaintKB;
      const overLazy = b.lazyKB !== undefined && lazy / 1024 > b.lazyKB;
      line += `; first paint ${(first / 1024).toFixed(1)} KB${b.firstPaintKB !== undefined ? ` of ${b.firstPaintKB} KB` : ""}${overFirst ? " OVER BUDGET" : ""}, lazy parts ${(lazy / 1024).toFixed(1)} KB${b.lazyKB !== undefined ? ` of ${b.lazyKB} KB` : ""}${overLazy ? " OVER BUDGET" : ""}`;
      if (overFirst || overLazy) failed = true;
    }
    if (pack) {
      let min;
      let minFirst;
      let minLazy;
      if (hasLazy) {
        const split = (file) => splitSizes(pack, file);
        let sizes;
        if (b.plugin) {
          const tmp = mkdtempSync(join(tmpdir(), "rte-both-"));
          const both = join(tmp, "both.mjs");
          writeFileSync(both, `export * from ${JSON.stringify(core)};\nexport * from ${JSON.stringify(entry)};\n`);
          try {
            const a = split(both);
            const c = split(core);
            sizes = { first: a.first - c.first, lazy: a.lazy - c.lazy, total: a.total - c.total };
          } finally { rmSync(tmp, { recursive: true, force: true }); }
        } else sizes = split(entry);
        ({ first: minFirst, lazy: minLazy, total: min } = sizes);
        minifiedBytes[`${meta.name} ${b.name} (first paint)`] = minFirst;
        minifiedBytes[`${meta.name} ${b.name} (lazy parts)`] = minLazy;
      } else if (b.plugin) {
        const tmp = mkdtempSync(join(tmpdir(), "rte-both-"));
        const both = join(tmp, "both.mjs");
        writeFileSync(both, `export * from ${JSON.stringify(core)};\nexport * from ${JSON.stringify(entry)};\n`);
        try { min = minified(both) - minified(core); } finally { rmSync(tmp, { recursive: true, force: true }); }
      } else min = minified(entry);
      minifiedBytes[`${meta.name} ${b.name}`] = min;
      const overMin = b.minGzipKB !== undefined && min / 1024 > b.minGzipKB;
      line += `; minified ${(min / 1024).toFixed(1)} KB${b.minGzipKB !== undefined ? ` of ${b.minGzipKB} KB` : ""}${overMin ? " OVER BUDGET" : ""}`;
      if (overMin) failed = true;
      if (hasLazy) {
        const overMinFirst = b.minFirstPaintGzipKB !== undefined && minFirst / 1024 > b.minFirstPaintGzipKB;
        line += ` (first paint ${(minFirst / 1024).toFixed(1)} KB${b.minFirstPaintGzipKB !== undefined ? ` of ${b.minFirstPaintGzipKB} KB` : ""}${overMinFirst ? " OVER BUDGET" : ""}, lazy parts ${(minLazy / 1024).toFixed(1)} KB)`;
        if (overMinFirst) failed = true;
      }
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
