// What the size and tree-shaking checks share: which built files an entry reaches, and bundling an entry with the pinned rathkit-pack.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

export const gz = (data) => gzipSync(data, { level: 9 }).length;
const IMPORT = /(?:import|export)\s[^;]*?from\s*["'](\.[^"']+)["']|import\s*["'](\.[^"']+)["']/g;
const BARE = /(?:import|export)\s[^;]*?from\s*["']([^."'/][^"']*)["']|import\s*["']([^."'/][^"']*)["']/g;
// import("./file.js") with a string literal: a part loaded on first use. A built file never has a computed specifier.
const DYNAMIC = /\bimport\(\s*["'](\.[^"']+)["']\s*\)/g;
const DYNAMIC_BARE = /\bimport\(\s*["']([^."'/][^"']*)["']\s*\)/g;

/**
 * Every built file an entry reaches through relative imports, the entry first. With `dynamic` (the default) a file loaded by
 * `import("./x.js")` counts too, so a part loaded on first use is still measured; without it, only what loads with the entry.
 */
export function reachable(entry, { dynamic = true } = {}) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(IMPORT)) visit(resolve(dirname(file), m[1] ?? m[2]));
    if (dynamic) for (const m of text.matchAll(DYNAMIC)) visit(resolve(dirname(file), m[1]));
  };
  visit(entry);
  return [...seen];
}

/** The built files an entry loads on first use only: reachable, but not through static imports alone. */
export function lazyFiles(entry) {
  const now = new Set(reachable(entry, { dynamic: false }));
  return reachable(entry).filter((f) => !now.has(f));
}

/** The names a built entry imports from other packages (its peers), as the names alone. */
export function bareImports(entryFile) {
  const names = new Set();
  for (const file of reachable(entryFile)) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(BARE)) names.add(m[1] ?? m[2]);
    for (const m of text.matchAll(DYNAMIC_BARE)) names.add(m[1]);
  }
  return [...names];
}

/** Packages a built entry imports by name. They are left out of its size: the app already has them. */
export const externalsOf = (entryFile) => bareImports(entryFile).flatMap((n) => ["--external", n]);

/**
 * Bundles `entryFile` with the binary `pack`. `external` is a list of package names to leave as imports (by default every package
 * the entry reaches by name). Returns the code and, with `meta`, rathkit-pack's metafile (inputs, and bytesInOutput of each).
 */
export function bundle(pack, entryFile, { minify = true, meta = false, external, cwd } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "rte-bundle-"));
  try {
    const out = join(dir, "out.mjs");
    const metaFile = join(dir, "meta.json");
    const externals = external ? external.flatMap((n) => ["--external", n]) : externalsOf(entryFile);
    execFileSync(pack, ["bundle", entryFile, "--outfile", out, ...(minify ? ["--minify"] : []), ...(meta ? [`--metafile=${metaFile}`] : []), ...externals], { stdio: ["ignore", "ignore", "pipe"], cwd });
    return { code: readFileSync(out, "utf8"), meta: meta ? JSON.parse(readFileSync(metaFile, "utf8")) : undefined };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Bundles `entryFile` with code splitting: every `import()` target becomes a chunk of its own, as a page loading the entry would
 * fetch it. Returns the chunks, each with its text and whether it loads with the entry (the entry chunk and what it imports by
 * static import, however deep) or only later; `code` is the text of the first group, the code a page runs before any lazy part, and `entry` the entry chunk alone.
 */
export function bundleSplit(pack, entryFile, { minify = true, external, cwd } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "rte-split-"));
  try {
    const out = join(dir, "out");
    const metaFile = join(dir, "meta.json");
    const externals = external ? external.flatMap((n) => ["--external", n]) : externalsOf(entryFile);
    execFileSync(pack, ["bundle", entryFile, "--splitting", "--outdir", out, "--format", "esm", ...(minify ? ["--minify"] : []), `--metafile=${metaFile}`, ...externals], { stdio: ["ignore", "ignore", "pipe"], cwd });
    const outputs = JSON.parse(readFileSync(metaFile, "utf8")).outputs;
    const entryName = Object.keys(outputs).find((k) => outputs[k].kind === "entry");
    if (!entryName) throw new Error(`rathkit-pack reported no entry chunk for ${entryFile}`);
    const first = new Set();
    const visit = (name) => {
      if (first.has(name) || !(name in outputs)) return;
      first.add(name);
      for (const i of outputs[name].imports ?? []) if (i.kind === "import-statement") visit(i.path);
    };
    visit(entryName);
    const chunks = Object.keys(outputs).map((name) => ({ name: basename(name), code: readFileSync(join(out, basename(name)), "utf8"), first: first.has(name) }));
    return { chunks, code: chunks.filter((c) => c.first).map((c) => c.code).join("\n"), entry: chunks.find((c) => basename(entryName) === c.name)?.code ?? "" };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The gzipped size of the entry bundled and minified. */
export const minified = (pack, entryFile) => gz(bundle(pack, entryFile).code);

/** Gzipped sizes of a split bundle: what loads with the entry, what loads on first use, and both (each chunk gzipped on its own). */
export function splitSizes(pack, entryFile) {
  const { chunks } = bundleSplit(pack, entryFile);
  const sum = (list) => list.reduce((n, c) => n + gz(c.code), 0);
  const first = sum(chunks.filter((c) => c.first));
  const lazy = sum(chunks.filter((c) => !c.first));
  return { first, lazy, total: first + lazy };
}
