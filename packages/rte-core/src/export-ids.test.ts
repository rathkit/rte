import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import type { Doc } from "./model.ts";

// A document the host built by hand may hold a note id the importer would never have let in. The writer does not trust it either.
test("a note id that is not a plain id cannot break out of its attribute", () => {
  const id = '"><img src=x onerror=alert(1)>';
  const doc = { blocks: [{ type: "p", content: [{ type: "note", id }] }, { type: "notes", items: [{ id, content: [] }] }] } as unknown as Doc;
  const html = exportHtml(doc);
  assert.ok(!html.includes("<img"), html);
  assert.ok(html.includes("&quot;"), html);
});

test("a note id of letters, digits, underscores and hyphens is written as it is", () => {
  const doc = { blocks: [{ type: "p", content: [{ type: "note", id: "n-1_a" }] }] } as unknown as Doc;
  assert.ok(exportHtml(doc).includes('<sup data-note="n-1_a"><a href="#fn-n-1_a" id="fnref-n-1_a"'));
});

test("a direction that is not a direction cannot break out of its attribute", () => {
  const dir = '"><img src=x onerror=alert(1)>';
  const doc = { blocks: [{ type: "p", dir, content: [{ type: "text", text: "a", marks: [] }] }] } as unknown as Doc;
  const html = exportHtml(doc);
  assert.ok(!html.includes("<img"), html);
});

test("a direction of rtl or ltr is written as it is", () => {
  const doc = { blocks: [{ type: "p", dir: "rtl", content: [{ type: "text", text: "a", marks: [] }] }] } as unknown as Doc;
  assert.ok(exportHtml(doc).includes('<p dir="rtl">'));
});
