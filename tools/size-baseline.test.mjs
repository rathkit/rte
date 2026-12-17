import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { baselineProblems, packVersionProblem, parsePackRef, recorded } from "./size-baseline.mjs";

const baseline = { margin: { percent: 1, bytes: 128 }, sizes: { "a big": 50_000, "a small": 1_000 }, history: [] };

test("growth inside the margin passes, growth beyond it fails with the numbers and the way out", () => {
  assert.deepEqual(baselineProblems(baseline, { "a big": 50_500, "a small": 1_128 }), []);
  const over = baselineProblems(baseline, { "a big": 50_501, "a small": 1_000 });
  assert.equal(over.length, 1);
  assert.match(over[0], /^a big grew from 50000 to 50501 bytes \(\+501\), over the margin of 500 bytes\..*--record/);
  assert.equal(baselineProblems(baseline, { "a big": 50_000, "a small": 1_129 }).length, 1);
});

test("a smaller entry always passes; a new or a vanished entry must be recorded", () => {
  assert.deepEqual(baselineProblems(baseline, { "a big": 10, "a small": 1 }), []);
  assert.match(baselineProblems(baseline, { "a big": 50_000, "a small": 1_000, "new": 5 })[0], /^new has no recorded size/);
  assert.match(baselineProblems(baseline, { "a big": 50_000 })[0], /^a small is recorded but no longer measured/);
});

test("recording sets every size and writes the reason, the date and both sizes into the history", () => {
  const next = recorded(baseline, { "a big": 51_000, "a small": 1_000, added: 7 }, "markdown tables", "2026-11-05");
  assert.deepEqual(next.sizes, { added: 7, "a big": 51_000, "a small": 1_000 });
  assert.deepEqual(next.history, [
    { date: "2026-11-05", entry: "a big", from: 50_000, to: 51_000, reason: "markdown tables" },
    { date: "2026-11-05", entry: "added", from: null, to: 7, reason: "markdown tables" },
  ]);
  assert.equal(baseline.history.length, 0, "the old baseline is not changed");
});

test("the checked-in baseline has every entry the packages budget, and passes against itself", () => {
  const file = JSON.parse(readFileSync(new URL("./size-baseline.json", import.meta.url), "utf8"));
  assert.ok(Object.keys(file.sizes).length >= 20);
  assert.deepEqual(baselineProblems(file, file.sizes), []);
});

const withMin = { ...baseline, minified: { pack: "1.0.0", sizes: { "a big": 30_000 } } };

test("the minified sizes are held to their own map and the sentences say so", () => {
  assert.deepEqual(baselineProblems(withMin, { "a big": 30_300 }, "minified"), []);
  const over = baselineProblems(withMin, { "a big": 30_301 }, "minified");
  assert.match(over[0], /^a big \(minified\) grew from 30000 to 30301 bytes/);
  assert.match(baselineProblems(withMin, { "a big": 30_000, other: 1 }, "minified")[0], /^other \(minified\) has no recorded size/);
  assert.match(baselineProblems(withMin, {}, "minified")[0], /^a big \(minified\) is recorded but no longer measured/);
});

test("recording the minified map keeps the upper bounds, stores the pack version and marks the history", () => {
  const next = recorded(withMin, { "a big": 29_000 }, "smaller", "2026-12-16", "minified", "1.1.0");
  assert.deepEqual(next.minified, { pack: "1.1.0", sizes: { "a big": 29_000 } });
  assert.deepEqual(next.sizes, baseline.sizes);
  assert.deepEqual(next.history, [{ date: "2026-12-16", entry: "a big (minified)", from: 30_000, to: 29_000, reason: "smaller" }]);
  assert.equal(recorded(baseline, { "a big": 1 }, "x", "d", "minified", "1.0.0").minified.sizes["a big"], 1, "a baseline with no minified map gets one");
});

test("tools/pack.ref is read, and a minifier of another version is refused", () => {
  const ref = parsePackRef("tag v1.2.3\nversion 1.2.3\nsha256 linux-x64-gnu abc\n");
  assert.deepEqual(ref, { tag: "v1.2.3", version: "1.2.3", sha256: { "linux-x64-gnu": "abc" } });
  assert.equal(packVersionProblem("rkp 1.2.3\n", ref), undefined);
  assert.match(packVersionProblem("rkp 1.2.4\n", ref), /is 1\.2\.4 but tools\/pack\.ref pins 1\.2\.3/);
  const file = parsePackRef(readFileSync(new URL("./pack.ref", import.meta.url), "utf8"));
  assert.equal(file.tag, `v${file.version}`);
});

test("the checked-in minified sizes were made by the pinned version and pass against themselves", () => {
  const file = JSON.parse(readFileSync(new URL("./size-baseline.json", import.meta.url), "utf8"));
  const ref = parsePackRef(readFileSync(new URL("./pack.ref", import.meta.url), "utf8"));
  assert.equal(file.minified.pack, ref.version);
  assert.deepEqual(Object.keys(file.minified.sizes), Object.keys(file.sizes));
  assert.deepEqual(baselineProblems(file, file.minified.sizes, "minified"), []);
});
