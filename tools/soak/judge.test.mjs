import assert from "node:assert/strict";
import { test } from "node:test";
import { flat } from "./judge.mjs";

const run = (heap, p95) => heap.map((heapKB, i) => ({ heapKB, p95: p95[i] }));

test("a flat run passes; growing memory or slowing actions fail; too short a run fails", () => {
  assert.equal(flat(run([4000, 4100, 4050, 4080, 4120, 4090], [1.3, 1.2, 1.3, 1.2, 1.3, 1.2])).ok, true);
  assert.equal(flat(run([4000, 4500, 5200, 6000, 6800, 7600], [1, 1, 1, 1, 1, 1])).ok, false, "memory grows");
  assert.equal(flat(run([4000, 4000, 4000, 4000, 4000, 4000], [1, 1, 2, 3, 4, 5])).ok, false, "actions slow down");
  assert.equal(flat(run([4000, 4000], [1, 1])).ok, false, "too short");
  assert.match(flat(run([4000, 4000, 9000], [1, 1, 1])).summary, /FAIL/);
});
