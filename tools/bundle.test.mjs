import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bareImports, bundleSplit, lazyFiles, reachable, splitSizes } from "./bundle.mjs";

// A built package where the entry statically imports shared.js and loads lazy.js on first use; lazy.js uses shared.js and
// shared2.js, and lazy2.js uses shared2.js, so shared2.js belongs to the lazy parts only.
const fixture = () => {
  const dir = mkdtempSync(join(tmpdir(), "rte-bundle-test-"));
  writeFileSync(join(dir, "package.json"), '{ "type": "module" }\n');
  mkdirSync(join(dir, "sub"));
  const files = {
    "a.js": 'import { s } from "./shared.js";\nimport { helper } from "peer-pkg";\nexport const main = () => s() + helper();\nexport const go = () => import("./sub/lazy.js");\nexport const go2 = () => import(\n  "./lazy2.js"\n);\n',
    "shared.js": "export function s() { return 1; }\n",
    "sub/lazy.js": 'import { s } from "../shared.js";\nimport { t } from "../shared2.js";\nexport function lazyOne() { return s() + t() + "lazy-one-marker"; }\nexport const more = () => import("lazy-peer");\n',
    "lazy2.js": 'import { t } from "./shared2.js";\nexport function lazyTwo() { return t() + "lazy-two-marker"; }\n',
    "shared2.js": 'export function t() { return "shared2-marker"; }\n',
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
};

test("reachable follows import() by default, and not when asked to leave it out", () => {
  const dir = fixture();
  try {
    const names = (list) => list.map((f) => f.slice(dir.length + 1)).sort();
    assert.deepEqual(names(reachable(join(dir, "a.js"))), ["a.js", "lazy2.js", "shared.js", "shared2.js", "sub/lazy.js"]);
    assert.deepEqual(names(reachable(join(dir, "a.js"), { dynamic: false })), ["a.js", "shared.js"]);
    assert.deepEqual(names(lazyFiles(join(dir, "a.js"))), ["lazy2.js", "shared2.js", "sub/lazy.js"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("bareImports sees packages named only in a lazy part", () => {
  const dir = fixture();
  try { assert.deepEqual(bareImports(join(dir, "a.js")).sort(), ["lazy-peer", "peer-pkg"]); } finally { rmSync(dir, { recursive: true, force: true }); }
});

// The split bundle needs the pinned minifier; elsewhere these are skipped.
const pack = process.env.RTE_PACK;
test("bundleSplit separates what loads with the entry from what loads on first use", { skip: !pack }, () => {
  const dir = fixture();
  try {
    const { chunks, code } = bundleSplit(pack, join(dir, "a.js"), { minify: false });
    assert.ok(code.includes("function s("), "the static import is in the first paint");
    assert.ok(!code.includes("lazy-one-marker") && !code.includes("lazy-two-marker") && !code.includes("shared2-marker"), "lazy code is not");
    const lazy = chunks.filter((c) => !c.first).map((c) => c.code).join("\n");
    assert.ok(lazy.includes("lazy-one-marker") && lazy.includes("lazy-two-marker") && lazy.includes("shared2-marker"));
    const sizes = splitSizes(pack, join(dir, "a.js"));
    assert.equal(sizes.total, sizes.first + sizes.lazy);
    assert.ok(sizes.first > 0 && sizes.lazy > 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
