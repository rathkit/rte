// Font family and size (roadmap 2.7, decision 2.1): values from the host's list only, kept on load and on paste, otherwise mapped to the
// nearest size or dropped; commands set and clear them; Clear formatting takes them away.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import type { Warning } from "../index.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { exportMarkdown } from "../markdown/index.ts";
import { pasteBlocks } from "../paste.ts";
import { fonts, type FontsOptions } from "./plugin.ts";

const OPTIONS: FontsOptions = {
  families: [{ label: "Serif", value: 'Georgia, "Times New Roman", serif' }, { label: "Mono", value: "Menlo, Consolas, monospace" }],
  sizes: [{ label: "Small", value: "12px" }, { label: "Normal", value: "16px" }, { label: "Large", value: "24px" }],
};
const make = (html: string, options: FontsOptions = OPTIONS, warnings: Warning[] = []) => {
  const e = createEngine({ platform: "other", onWarning: (w) => warnings.push(w) });
  e.use(fonts(options));
  e.setDocument(importHtml(html, e.importOptions));
  return e;
};
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const SERIF = 'font-family: Georgia, &quot;Times New Roman&quot;, serif;';

test("loading keeps a family and a size from the list, and drops or maps the rest", () => {
  const e = make('<p><span style="font-family: Georgia, serif">a</span> <span style="font-family: Papyrus">b</span> <span style="font-size: 24px">c</span> <span style="font-size: 17px">d</span></p>');
  assert.equal(html(e), `<p><span style="${SERIF}">a</span> b <span style="font-size: 24px;">c</span> <span style="font-size: 16px;">d</span></p>`);
  assert.equal(exportHtml(importHtml(html(e), e.importOptions)), html(e), "what is written reads back the same");
});

test("without the plugin no font is kept; pasting goes through the same list", () => {
  assert.equal(exportHtml(importHtml('<p><span style="font-family: Georgia; font-size: 24px">a</span></p>')), "<p>a</p>");
  const e = make("<p></p>");
  const pasted = pasteBlocks({ html: '<p><span style="font-family: &quot;Menlo&quot;, monospace; font-size: 18pt">a</span><span style="font-size: 1.5rem">b</span></p>' }, [], e.importOptions);
  assert.equal(exportHtml({ blocks: pasted }), '<p><span style="font-family: Menlo, Consolas, monospace;"><span style="font-size: 24px;">a</span></span><span style="font-size: 24px;">b</span></p>');
});

test("a value that is not plain, or is listed twice, is left out with a warning", () => {
  const warnings: Warning[] = [];
  const e = make('<p><span style="font-size: 16px">a</span></p>', { families: [{ label: "Bad", value: "x; background: url(//e)" }, { label: "Ok", value: "Menlo" }, { label: "Again", value: "menlo" }], sizes: [{ label: "Bad", value: "big" }, { label: "Ok", value: "16px" }] }, warnings);
  assert.equal(warnings.filter((w) => w.code === "plugin-message").length, 3);
  assert.equal(html(e), '<p><span style="font-size: 16px;">a</span></p>');
  assert.equal(e.commands.run("font.family", "x; background: url(//e)"), false);
});

test("font.size and font.family set, report and clear the value on selected text", () => {
  const e = make("<p>abc def</p>");
  e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 3 } });
  assert.equal(e.commands.run("font.size", "24px"), true);
  assert.equal(html(e), '<p><span style="font-size: 24px;">abc</span> def</p>');
  assert.equal(e.commands.state("font.size").value, "24px");
  assert.equal(e.commands.run("font.size", "13px"), false, "a size not in the list changes nothing");
  e.commands.run("font.family", 'Georgia, "Times New Roman", serif');
  assert.equal(e.commands.state("font.family").value, 'Georgia, "Times New Roman", serif');
  e.commands.run("font.size", "");
  assert.equal(html(e), `<p><span style="${SERIF}">abc</span> def</p>`);
  e.commands.run("format.clear");
  assert.equal(html(e), "<p>abc def</p>", "Clear formatting takes both away");
});

test("at a caret the choice is for the text typed next", () => {
  const e = make("<p>ab</p>");
  e.setSelection({ anchor: { path: [0], offset: 2 }, focus: { path: [0], offset: 2 } });
  e.commands.run("font.size", "12px");
  e.commands.run("text.insert", { text: "c" });
  assert.equal(html(e), '<p>ab<span style="font-size: 12px;">c</span></p>');
});

test("Markdown has no fonts, and the menus list the values then a way to clear", () => {
  const e = make('<p><span style="font-size: 24px">a</span></p>');
  assert.equal(exportMarkdown(e.document), "a");
  const menus = e.ui.items("toolbar.main").filter((i) => i.id === "font-family" || i.id === "font-size");
  assert.deepEqual(menus.map((m) => m.kind === "menu" && m.items.map((i) => i.id)), [["font-family-0", "font-family-1", "font-family-none"], ["font-size-0", "font-size-1", "font-size-2", "font-size-none"]]);
});
