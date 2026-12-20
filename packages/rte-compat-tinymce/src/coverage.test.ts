import assert from "node:assert/strict";
import { test } from "node:test";
import { words } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";
import { compat } from "./index.ts";

const names = (rows: readonly { name: string }[]): string[] => rows.map((r) => r.name).sort();
const sorted = (list: string): string[] => [...new Set(words(list))].sort();

test("the table has a row for every documented name, and no others", () => {
  assert.equal(compat.version, documented.version);
  assert.deepEqual(names(compat.coverage.options), sorted(documented.options));
  assert.deepEqual(names(compat.coverage.methods), sorted(documented.methods));
  assert.deepEqual(names(compat.coverage.events), sorted(documented.events));
});

test("every row says what it comes to", () => {
  for (const row of [...compat.coverage.options, ...compat.coverage.methods, ...compat.coverage.events]) {
    assert.match(row.fit, /^(mapped|approximated|ignored|refused)$/);
    assert.ok(row.note.length > 8, row.name);
  }
});
