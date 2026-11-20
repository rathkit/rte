import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { breaks, judge, parseAccepted, parseSurface } from "./check-api.mjs";

const before = parseSurface(["# @rathkit/a", "value one", "value two", "type Shape", "# @rathkit/a/sub", "value three", ""].join("\n"));

test("reads an export list by entry point", () => {
  assert.deepEqual([...before.keys()], ["@rathkit/a", "@rathkit/a/sub"]);
  assert.equal(before.get("@rathkit/a")?.get("Shape"), "type");
});

test("a removed name, a value turned type and a removed entry point are breaks; additions and a type turned value are not", () => {
  const after = parseSurface(["# @rathkit/a", "type one", "value Shape", "value added", "# @rathkit/b", "value fresh", ""].join("\n"));
  assert.deepEqual(breaks(before, after).map((b) => `${b.specifier} ${b.name}`), ["@rathkit/a one", "@rathkit/a two", "@rathkit/a/sub *"]);
  assert.deepEqual(breaks(before, before), []);
});

test("a break passes only when listed for the same base release, and a listed break that did not happen fails", () => {
  const after = parseSurface(["# @rathkit/a", "value one", "type Shape", "# @rathkit/a/sub", "value three", ""].join("\n"));
  const accepted = parseAccepted([
    "# a comment",
    "",
    "v1.0.0 @rathkit/a two renamed to one",
    "v0.9.0 @rathkit/a one an older release: does not apply",
    "v1.0.0 @rathkit/a/sub three never removed",
    "broken line",
  ].join("\n"));
  const result = judge("v1.0.0", before, after, accepted);
  assert.deepEqual(result.unlisted, []);
  assert.deepEqual(result.accepted.map((b) => b.name), ["two"]);
  assert.deepEqual(result.unused.map((a) => a.line), [5]);
  assert.deepEqual(result.malformed.map((a) => a.line), [6]);
  assert.deepEqual(judge("v1.1.0", before, after, accepted).unlisted.map((b) => b.name), ["two"]);
});

test("the accepted list in the repository parses", () => {
  const list = parseAccepted(readFileSync(new URL("./api-breaks.txt", import.meta.url), "utf8"));
  assert.ok(list.every((a) => /^v\d/.test(a.base) && a.specifier.startsWith("@rathkit/") && a.name && a.reason), JSON.stringify(list));
});
