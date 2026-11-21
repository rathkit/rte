// What a table says of itself (caption, width, placement), cell vertical alignment and header scope, in and out of HTML (roadmap 2.5).
import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import { importHtml } from "./import.ts";
import { defaultPaste } from "./paste.ts";
import { fromGrid, toGrid } from "./tablegrid.ts";
import type { Table } from "./model.ts";

const load = (html: string): string => exportHtml(importHtml(html));
const paste = (html: string): string => exportHtml({ blocks: defaultPaste({ html }) });

test("a caption, a width and a placement are written and read back unchanged", () => {
  const html = '<table style="width: 80%; margin-left: auto; margin-right: auto;"><caption>Fees &amp; dues</caption><tbody><tr><td>a</td></tr></tbody></table>';
  assert.equal(load(html), html);
  const right = '<table style="width: 300px; margin-left: auto;"><tbody><tr><td>a</td></tr></tbody></table>';
  assert.equal(load(right), right);
  const table = importHtml(html).blocks[0] as Table;
  assert.equal(table.caption, "Fees & dues");
  assert.equal(table.width, "80%");
  assert.equal(table.align, "center");
});

test("the old forms are read: a width attribute, align on the table, align and valign on a cell", () => {
  assert.equal(
    load('<table width="500" align="right"><tr><td align="center" valign="top">a</td><td style="text-align: right; vertical-align: bottom">b</td></tr></table>'),
    '<table style="width: 500px; margin-left: auto;"><tbody><tr><td style="vertical-align: top;"><p style="text-align: center;">a</p></td><td style="vertical-align: bottom;"><p style="text-align: right;">b</p></td></tr></tbody></table>',
  );
  // A paragraph that says its own alignment keeps it.
  assert.match(load('<table><tr><td align="center"><p style="text-align: right">a</p></td></tr></table>'), /<p style="text-align: right;">a<\/p>/);
  // `text-align` on a table aligns its content, not the table, so it does not place the table.
  assert.match(load('<table style="text-align: center"><tr><td>a</td></tr></table>'), /^<table><tbody>/);
  // Values outside the model are ignored.
  assert.equal(load('<table width="calc(10px)" style="margin-left: 3em"><tr><td valign="baseline">a</td></tr></table>'), "<table><tbody><tr><td>a</td></tr></tbody></table>");
});

test("pasting keeps the caption and the width, not the placement or cell alignment (paste reads meaning, not looks)", () => {
  assert.equal(
    paste('<table width="100%" align="center"><caption>C</caption><tr><td valign="top" align="center">a</td><td>b</td></tr></table>'),
    '<table style="width: 100%;"><caption>C</caption><tbody><tr><td>a</td><td>b</td></tr></tbody></table>',
  );
});

test("a caption is plain text, at most 1000 characters, and an empty one is none", () => {
  assert.equal(load("<table><caption> <b>Bold</b> <script>x</script>words </caption><tr><td>a</td></tr></table>"), "<table><caption>Bold words</caption><tbody><tr><td>a</td></tr></tbody></table>");
  assert.equal((importHtml(`<table><caption>${"x".repeat(1200)}</caption><tr><td>a</td></tr></table>`).blocks[0] as Table).caption?.length, 1000);
  assert.equal(load("<table><caption>  </caption><tr><td>a</td></tr></table>"), "<table><tbody><tr><td>a</td></tr></tbody></table>");
});

test("header scope: a row of header cells heads columns, a header cell among data cells heads its row", () => {
  // A header row and a header column.
  assert.equal(
    load("<table><tr><th>-</th><th>A</th></tr><tr><th>1</th><td>x</td></tr></table>"),
    '<table><tbody><tr><th scope="col">-</th><th scope="col">A</th></tr><tr><th scope="row">1</th><td>x</td></tr></tbody></table>',
  );
  // A header column alone: the first row's header is a row header too.
  assert.equal(
    load("<table><tr><th>1</th><td>x</td></tr><tr><th>2</th><td>y</td></tr></table>"),
    '<table><tbody><tr><th scope="row">1</th><td>x</td></tr><tr><th scope="row">2</th><td>y</td></tr></tbody></table>',
  );
});

test("a change to the grid keeps what the table says of itself", () => {
  const table = importHtml('<table class="x" style="width: 50%; margin-left: auto;"><caption>C</caption><tr><td>a</td></tr></table>').blocks[0] as Table;
  const again = fromGrid(toGrid(table));
  assert.equal(again.caption, "C");
  assert.equal(again.width, "50%");
  assert.equal(again.align, "right");
});

test("nested tables: a table in a cell is read, written and keeps its own caption", () => {
  const html = "<table><tbody><tr><td><table><caption>inner</caption><tbody><tr><td>a</td></tr></tbody></table></td></tr></tbody></table>";
  assert.equal(load(html), html);
});
