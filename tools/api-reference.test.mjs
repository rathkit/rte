import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { SITE, membersWithDocs, parseDoc } from "./api-reference.mjs";

const packages = new URL("../packages/", import.meta.url);

test("a doc comment is read into its prose, its deprecation note and its examples", () => {
  const doc = parseDoc(["Does a thing.", "More of it.", "", "@example", "```ts", "run();", "```", "", "@deprecated Use `other`.", "@example", "again();"].join("\n"));
  assert.equal(doc.text, "Does a thing.\nMore of it.");
  assert.equal(doc.deprecated, "Use `other`.");
  assert.deepEqual(doc.examples, ["run();", "again();"]);
  assert.deepEqual(parseDoc(undefined), { text: "", deprecated: undefined, examples: [] });
});

test("the members of a declaration come with their own doc comments", () => {
  const code = `interface Host {
    /** The first. */
    readonly a: string;
    b(x: number): void;
    /**
     * The third,
     * in two lines.
     */
    c<T>(f: (v: T) => void): () => void;
    private hidden;
}`;
  const members = membersWithDocs(code);
  assert.deepEqual(members.map((m) => m.name), ["a", "b", "c"]);
  assert.equal(members[0].doc, "The first.");
  assert.equal(members[1].doc, undefined);
  assert.equal(members[2].doc, "The third,\nin two lines.");
  assert.equal(members[2].code, "c<T>(f: (v: T) => void): () => void");
});

test("every package README links to its page of the API reference", () => {
  const names = readdirSync(packages).sort();
  assert.ok(names.length >= 28);
  for (const dir of names) {
    const readme = readFileSync(new URL(`${dir}/README.md`, packages), "utf8");
    assert.ok(readme.includes(`${SITE}/${dir}/`), `${dir}: the README has no link to ${SITE}/${dir}/`);
  }
});

test("the reference is in docs/api: an index, a page for every package and the cross-cutting pages", () => {
  const files = new Set(readdirSync(new URL("../docs/api/", import.meta.url)));
  for (const page of ["index.md", "index.json", "options.md", "events.md", "commands.md", "warnings.md", "tokens.md", "plugin-api.md"]) assert.ok(files.has(page), page);
  for (const dir of readdirSync(packages)) assert.ok(files.has(`${dir}.md`), `${dir}.md`);
});
