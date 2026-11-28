import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { differences, hashTree } from "./check-reproducible.mjs";

test("two builds are compared file by file, and every kind of difference is named", () => {
  const a = new Map([["x.tgz", "1"], ["y.tgz", "2"], ["only-a.tgz", "3"]]);
  const b = new Map([["x.tgz", "1"], ["y.tgz", "9"], ["only-b.tgz", "4"]]);
  assert.deepEqual(differences(a, b), [["y.tgz", "different content"], ["only-a.tgz", "only in the first build"], ["only-b.tgz", "only in the second build"]]);
  assert.deepEqual(differences(a, new Map(a)), []);
});

test("a folder is hashed by content, and with modes also by permission bits", () => {
  const make = (mode) => {
    const dir = mkdtempSync(join(tmpdir(), "rte-repro-test-"));
    mkdirSync(join(dir, "sub"));
    writeFileSync(join(dir, "sub", "f.js"), "same");
    chmodSync(join(dir, "sub", "f.js"), mode);
    return dir;
  };
  const one = make(0o644);
  const two = make(0o600);
  assert.deepEqual(differences(hashTree(one), hashTree(two)), []);
  assert.deepEqual(differences(hashTree(one, true), hashTree(two, true)), [[join("sub", "f.js"), "different content"]]);
});
