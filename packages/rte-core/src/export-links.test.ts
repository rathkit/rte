// A document handed to the engine as an object is not read through the importer, so a link that would run code is stopped where it is written.
import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import { importHtml } from "./import.ts";
import { exportMarkdown } from "./markdown/index.ts";
import type { Doc } from "./model.ts";

const linked = (href: string): Doc => ({ blocks: [{ type: "p", content: [{ type: "text", text: "word", marks: [{ type: "link", href, newTab: true, title: "t" }, { type: "bold" }] }] }] }) as unknown as Doc;

for (const href of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " \tjavascript:alert(1)", "java\nscript:alert(1)", "java\u0000script:alert(1)", "\u2006javascript:alert(1)", "javascript\t:alert(1)", "vbscript:x"]) {
  test(`a link to ${JSON.stringify(href)} is written as its words`, () => {
    assert.equal(exportHtml(linked(href)), "<p><strong>word</strong></p>");
    assert.equal(exportMarkdown(linked(href)).trim(), "**word**");
  });
}

test("every other address is written, a scheme the site allows among them", () => {
  for (const href of ["https://example.com/?q=javascript:1", "/javascript:x", "#javascript:x", "mailto:a@example.com", "tel:1", "file:///share/a.pdf", "app+x:open"]) {
    assert.match(exportHtml(linked(href)), /<a href="/, href);
    assert.match(exportMarkdown(linked(href)), /\[.*\]\(/, href);
  }
  const html = '<p><a href="file:///share/a.pdf">x</a></p>';
  assert.equal(exportHtml(importHtml(html, { linkSchemes: ["https", "file"] })), html);
});
