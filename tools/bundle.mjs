// What the size and tree-shaking checks share: which built files an entry reaches, and bundling an entry with the pinned rathkit-pack.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

export const gz = (data) => gzipSync(data, { level: 9 }).length;
const IMPORT = /(?:import|export)\s[^;]*?from\s*["'](\.[^"']+)["']|import\s*["'](\.[^"']+)["']/g;
const BARE = /(?:import|export)\s[^;]*?from\s*["']([^."'/][^"']*)["']|import\s*["']([^."'/][^"']*)["']/g;

/** Every built file an entry reaches through relative imports, the entry first. */
export function reachable(entry) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) visit(resolve(dirname(file), m[1] ?? m[2]));
  };
  visit(entry);
  return [...seen];
}

/** The names a built entry imports from other packages (its peers), as the names alone. */
export function bareImports(entryFile) {
  const names = new Set();
  for (const file of reachable(entryFile)) for (const m of readFileSync(file, "utf8").matchAll(BARE)) names.add(m[1] ?? m[2]);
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

/** The gzipped size of the entry bundled and minified. */
export const minified = (pack, entryFile) => gz(bundle(pack, entryFile).code);
