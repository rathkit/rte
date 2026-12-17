import assert from "node:assert/strict";
import { test } from "node:test";
import { checkAll, problems, selectorsOf } from "./check-style-selectors.mjs";

test("the rules of a stylesheet, nested at-rules included, without their declarations or comments", () => {
  const css = '/* a + b */ .a, .b > .c { color: red; } @media (min-width: 1px) { .d + .e { margin: 0; } } @layer x; [data-x="a,b"] { top: 0 }';
  assert.deepEqual(selectorsOf(css), [".a", ".b > .c", ".d + .e", '[data-x="a,b"]']);
});

test("a sibling combinator or :nth-* test under the writing area is a problem", () => {
  for (const selector of ['[data-rte-part="content"] :is(td, th) > p + p', '[data-rte-part="content"] p ~ p', '[data-rte-part="content"] li:nth-child(2n)', '[data-rte-part="content"] p:nth-of-type(n+2)', "p + p"]) {
    assert.equal(problems(`${selector} { margin: 0 }`).length, 1, selector);
  }
});

test("a selector that does not look at neighbors is fine, whatever else it says", () => {
  for (const selector of ['[data-rte-part="content"] :is(td, th) > p:not(:first-child)', '[data-rte-part="content"] > :first-child > :last-child', '[data-rte-part="content"] a[href*="+"]', '[data-rte-part="content"]:has(+ [data-rte-part="status"])', '[data-rte-part="find-line"] + [data-rte-part="find-line"]']) {
    assert.deepEqual(problems(`${selector} { margin: 0 }`), [], selector);
  }
});

test("every stylesheet of the packages is free of selectors that look at a block's neighbors", () => {
  const { files, problems: found } = checkAll();
  assert.ok(files.length >= 6);
  assert.deepEqual(found, []);
});
