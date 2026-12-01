import assert from "node:assert/strict";
import { test } from "node:test";
import { linkProblems, rootVersionProblems } from "./readme-checks.mjs";

const at = "https://github.com/rathkit/rte";
const v = "0.3.0-beta.1";

test("a repository link must name the tag of the package's own version", () => {
  const found = linkProblems(`[a](${at}/blob/main/docs/SUPPORT.md) [b](${at}/blob/v0.2.0-beta.0/CHANGELOG.md)`, v, () => true);
  assert.equal(found.length, 2);
  assert.match(found[0], /blob\/main\/docs\/SUPPORT\.md/);
});

test("a link at the right tag, with a heading, and the bare repository address are accepted", () => {
  assert.deepEqual(linkProblems(`<${at}> [a](${at}/blob/v${v}/docs/SUPPORT.md#x) [b](${at}/issues)`, v, () => true), []);
});

test("a link to a file that is not there at the tag fails", () => {
  const asked = [];
  const found = linkProblems(`[a](${at}/blob/v${v}/docs/NOPE.md#x)`, v, (path) => { asked.push(path); return false; });
  assert.deepEqual(asked, ["docs/NOPE.md"]);
  assert.equal(found.length, 1);
});

const status = (x) => `**Status: beta.** \`${x}\` of the packages is on npm.\n`;
const published = (x) => `They are on npm at \`${x}\` under \`next\`.\n`;

test("both status lines of the main README must name the packages' version", () => {
  assert.deepEqual(rootVersionProblems(status(v) + published(v), v), []);
  assert.equal(rootVersionProblems(status("0.2.0-beta.0") + published(v), v).length, 1);
  assert.equal(rootVersionProblems(status("0.2.0-beta.0") + published("0.2.0-beta.0"), v).length, 2);
});

test("a main README that lost a status line fails", () => {
  assert.equal(rootVersionProblems(status(v), v).length, 1);
});
