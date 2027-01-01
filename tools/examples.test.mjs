import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { combinations, loadExamples } from "./examples.mjs";

const examples = await loadExamples();

test("a marker for a live example in the docs names one that is here", () => {
  const docs = new URL("../docs/", import.meta.url);
  const ids = new Set(examples.map((e) => e.id));
  const markers = readdirSync(docs, { recursive: true }).filter((f) => f.endsWith(".md")).flatMap((f) => [...readFileSync(new URL(f, docs), "utf8").matchAll(/^<!-- live: (.*?) -->$/gm)].map((m) => [f, m[1]]));
  assert.ok(markers.length > 0);
  for (const [file, name] of markers) assert.ok(name.startsWith("rte/") && ids.has(name.slice(4)), `${file}: there is no example ${name}`);
});

test("there are examples", () => assert.ok(examples.length > 0));

for (const { id, file, module: example } of examples) {
  test(`${id}: has the shape the site reads`, () => {
    assert.equal(example.id, id, "the id is the file's name");
    for (const name of ["title", "html", "markup"]) assert.ok(typeof example[name] === "string" && example[name], name);
    assert.ok(example.styles.every((s) => /^@rathkit\/[a-z-]+\/[a-z-]+\.css$/.test(s)), "the styles are our packages' files");
    assert.equal(typeof example.mount, "function");
    assert.ok(example.options.length >= 1 && example.options.length <= 3, "one to three options");
    for (const option of example.options) {
      assert.ok(option.name && option.label, "an option has a name and a label");
      assert.ok(option.values.length >= 2 && option.values.every((v) => v.label && v.value !== undefined), `${option.name} has labeled values`);
    }
  });

  test(`${id}: imports nothing until it is mounted`, () => {
    assert.doesNotMatch(readFileSync(file, "utf8"), /^import\s/m);
  });

  test(`${id}: each choice changes the snippet, and the defaults are what no choice gives`, () => {
    const all = combinations(example.options);
    assert.equal(new Set(all.map((values) => example.snippet(values))).size, all.length);
    assert.equal(example.snippet(all[0]), example.snippet());
    const imported = new Set(all.flatMap((values) => [...example.snippet(values).matchAll(/^import "([^"]+\.css)";$/gm)].map((m) => m[1])));
    assert.deepEqual([...imported].sort(), example.styles.toSorted(), "the styles are those the versions of the snippet import");
    for (const values of all) assert.ok(example.snippet(values).trimEnd().split("\n").length <= 21, "the snippet fits on a screen with the editor");
  });
}
