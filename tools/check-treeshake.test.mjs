import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  budgetProblems, carriedFiles, declaredNames, exportFiles, leftover, leftoverProblems, probeProblems, purityProblems, runPurityProbe, sideEffectFiles, sideEffectsProblems,
} from "./check-treeshake.mjs";

test("exportFiles reads the code files an exports map names, in either shape, and leaves styles and types out", () => {
  const meta = { exports: { ".": { types: "./dist/index.d.ts", default: "./dist/index.js" }, "./x": "./dist/x.js", "./a.css": "./css/a.css", "./t": { types: "./t.d.ts" } } };
  assert.deepEqual(exportFiles(meta), { ".": "dist/index.js", "./x": "dist/x.js" });
});

test("sideEffects: absent is a problem, false is fine, a list must name files that exist, a bare pattern matches anywhere", () => {
  const code = { name: "p", exports: { ".": "./dist/index.js" } };
  assert.match(sideEffectsProblems(code, [])[0], /^p exports code but its package\.json has no "sideEffects"/);
  assert.deepEqual(sideEffectsProblems({ ...code, sideEffects: false }, []), []);
  assert.deepEqual(sideEffectsProblems({ ...code, sideEffects: ["./dist/define.js", "*.css"] }, ["dist/define.js", "css/a.css"]), []);
  assert.deepEqual(sideEffectsProblems({ ...code, sideEffects: ["./dist/define.js"] }, ["dist/index.js"]), ['p: "sideEffects" lists ./dist/define.js, which is not in the package']);
  assert.deepEqual(sideEffectsProblems({ name: "styles", sideEffects: false }, []), [], "a package with no code exports has nothing to say");
  assert.deepEqual([...sideEffectFiles({ sideEffects: ["./dist/define.js"] }, ["dist/define.js", "dist/index.js"])], ["dist/define.js"]);
  assert.deepEqual([...sideEffectFiles({ sideEffects: false }, ["dist/index.js"])], []);
});

test("every export needs a budget or a stated exemption, and an exemption that is not needed is a problem too", () => {
  const meta = { name: "p", exports: { ".": "./dist/index.js", "./a": "./dist/a.js", "./b": "./dist/b.js" }, rathkit: { budgets: [{ entry: "dist/index.js" }, { entry: "dist/a.js" }] } };
  assert.deepEqual(budgetProblems(meta, { "./b": "data" }), []);
  assert.match(budgetProblems(meta, {})[0], /^p \.\/b \(dist\/b\.js\) has no size budget and no exemption/);
  assert.match(budgetProblems(meta, { "./b": "x", "./a": "y" })[0], /^p: \.\/a has a size budget now/);
  assert.match(budgetProblems(meta, { "./b": "x", "./zzz": "y" })[0], /^p: the exemption for \.\/zzz names no export/);
});

test("the real rte-core package has a budget or an exemption for every export", () => {
  const meta = JSON.parse(readFileSync(new URL("../packages/rte-core/package.json", import.meta.url), "utf8"));
  const config = JSON.parse(readFileSync(new URL("./treeshake-probes.json", import.meta.url), "utf8"));
  assert.deepEqual(budgetProblems(meta, config.unbudgeted), []);
});

test("purity problems say what was touched, added or changed, and an allowed read is let through", () => {
  assert.deepEqual(purityProblems("f", { threw: null, touched: [], added: [], changed: [] }), []);
  assert.deepEqual(purityProblems("f", { threw: "boom", touched: ["window"], added: ["x"], changed: ["Array.prototype.at"] }), [
    "f throws when it is imported: boom", "f reads window when it is imported", "f adds the global x when it is imported", "f changes Array.prototype.at when it is imported",
  ]);
  assert.deepEqual(purityProblems("f", { touched: ["HTMLElement"] }, { HTMLElement: "why" }), []);
});

test("the purity probe sees a page global read, a new global and a changed prototype, and nothing in a clean module", () => {
  const dir = mkdtempSync(join(tmpdir(), "rte-purity-test-"));
  try {
    const write = (name, code) => { const file = join(dir, name); writeFileSync(file, code); return file; };
    const clean = runPurityProbe(write("clean.mjs", "export const a = [1, 2].map((x) => x + 1);\n"));
    assert.deepEqual([clean.threw, clean.touched, clean.added, clean.changed], [null, [], [], []]);
    const page = runPurityProbe(write("page.mjs", 'export const here = typeof window === "undefined" && typeof setTimeout === "function";\n'));
    assert.deepEqual(page.touched.sort(), ["setTimeout", "window"]);
    const globals = runPurityProbe(write("globals.mjs", "globalThis.leaked = 1; Array.prototype.last = function () {};\n"));
    assert.deepEqual(globals.added, ["leaked"]);
    assert.deepEqual(globals.changed, ["Array.prototype.last"]);
    assert.match(runPurityProbe(write("throws.mjs", 'throw new Error("no page");\n')).threw, /no page/);
    assert.match(runPurityProbe(write("peer.mjs", 'import "not-installed-anywhere";\n')).skipped, /not-installed-anywhere/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const built = {
  "dist/model.js": "export const MODEL = 1;\nexport function normalize() {}\nconst SHARED = 0;\n",
  "dist/engine.js": "export class Engine {}\nconst SHARED = 1;\nfunction helper() {}\n",
  "dist/import.js": "export function importHtml() {}\n",
};

test("a built file is carried when the bundle declares a name only that file declares; a name two files share says nothing", () => {
  assert.deepEqual(declaredNames("const a = 1;\n  const nested = 2;\nexport async function b() {}\nclass C {}\nlet d, e;\n"), new Set(["a", "b", "C", "d"]));
  assert.deepEqual(carriedFiles("function normalize() {}\nconst SHARED = 1;\n", built), [["dist/model.js", 1]]);
  assert.deepEqual(carriedFiles("const SHARED = 1;\n", built), []);
  assert.deepEqual(carriedFiles("", built), []);
});

test("a probe fails when a forbidden file is carried, or when something outside the allowed files is declared", () => {
  assert.deepEqual(probeProblems({ name: "p", forbid: ["engine.js"] }, "function normalize() {}\n", built), []);
  const forbidden = probeProblems({ name: "p", forbid: ["engine.js"] }, "class Engine {}\nfunction normalize() {}\n", built);
  assert.equal(forbidden[0], "p: the bundle carries dist/engine.js (1 names)");
  assert.match(forbidden[1], /carried: dist\/model\.js 1; dist\/engine\.js 1/);
  assert.deepEqual(probeProblems({ name: "q", only: ["model.js"] }, "function normalize() {}\nconst MODEL = 1;\n", built), []);
  assert.match(probeProblems({ name: "q", only: ["model.js"] }, "function normalize() {}\nfunction stray() {}\n", built)[0], /^q: the bundle declares more than model\.js has: stray/);
});

test("what an import leaves behind is read after the imports of left-out packages are taken away", () => {
  assert.equal(leftover('import "react";\nimport { a } from "react";\nexport {};\n', ["react"]), "");
  assert.equal(leftover('import "react";\nconst x = f();\n', ["react"]), "const x = f();");
  assert.equal(leftover("", []), "");
});

test("an entry that leaves code must be on the known list, may not leave more than listed, and leaves it once it is clean", () => {
  assert.deepEqual(leftoverProblems("e", "", undefined), []);
  assert.match(leftoverProblems("e", "x=f()", undefined)[0], /^e: importing it alone still leaves 5 bytes/);
  assert.deepEqual(leftoverProblems("e", "x=f()", { maxBytes: 5, reason: "r" }), []);
  assert.match(leftoverProblems("e", "x=f()", { maxBytes: 4, reason: "r" })[0], /more than the 4 it is known to leave \(r\)/);
  assert.match(leftoverProblems("e", "", { maxBytes: 4, reason: "r" })[0], /take it off "knownImpure"/);
});
