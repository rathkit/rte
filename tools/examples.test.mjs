import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { combinations, loadExamples } from "./examples.mjs";

const examples = await loadExamples();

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
    for (const style of example.styles) assert.ok(example.snippet().includes(`import "${style}";`), style);
  });
}
