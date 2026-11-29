// Table properties and accessibility (roadmap 2.5): header column, the properties dialog's command, cell alignment, equal widths, and a
// structure check that a table built with the commands is one assistive technology can read.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { parseHtml, type HElement, type HNode } from "../html/parse.ts";
import { caret, containerPaths } from "../path.ts";
import { tables } from "./plugin.ts";

const make = (html: string) => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: (w) => { throw new Error(w.message); } });
  e.use(tables());
  return e;
};
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const inCell = (e: ReturnType<typeof make>, r: number, c: number) => {
  const path = containerPaths(e.document).find((p) => p[1] === r && p[2] === c);
  assert.ok(path);
  e.setSelection(caret({ path, offset: 0 }));
};
const GRID = "<table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table>";

test("table.headerColumn turns the first column into row headers and back; its state follows", () => {
  const e = make(GRID);
  inCell(e, 1, 1);
  assert.equal(e.commands.state("table.headerColumn").active, false);
  e.commands.run("table.headerColumn");
  assert.equal(html(e), '<table><tbody><tr><th scope="row">a</th><td>b</td></tr><tr><th scope="row">c</th><td>d</td></tr></tbody></table>');
  assert.equal(e.commands.state("table.headerColumn").active, true);
  e.commands.run("table.header");
  assert.equal(html(e), '<table><tbody><tr><th scope="col">a</th><th scope="col">b</th></tr><tr><th scope="row">c</th><td>d</td></tr></tbody></table>');
  e.commands.run("table.headerColumn");
  assert.equal(html(e), '<table><tbody><tr><th scope="col">a</th><th scope="col">b</th></tr><tr><td>c</td><td>d</td></tr></tbody></table>');
  e.undo();
  assert.equal(e.commands.state("table.headerColumn").active, true, "one undo step");
});

test("table.properties reads and sets caption, width, position and the header row and column, as one undo step", () => {
  const e = make(GRID);
  inCell(e, 0, 0);
  assert.deepEqual(e.commands.state("table.properties").value, { caption: "", width: "", align: "", headerRow: false, headerColumn: false });
  e.commands.run("table.properties", { caption: " Results ", width: "80%", align: "center", headerRow: true, headerColumn: true });
  assert.equal(html(e), '<table style="width: 80%; margin-left: auto; margin-right: auto;"><caption>Results</caption><tbody><tr><th scope="col">a</th><th scope="col">b</th></tr><tr><th scope="row">c</th><td>d</td></tr></tbody></table>');
  assert.deepEqual(e.commands.state("table.properties").value, { caption: "Results", width: "80%", align: "center", headerRow: true, headerColumn: true });
  // A bare number is pixels; empty takes a property away; what is left out stays.
  e.commands.run("table.properties", { width: "400" });
  assert.match(html(e), /^<table style="width: 400px; margin-left: auto; margin-right: auto;"><caption>Results<\/caption>/);
  e.commands.run("table.properties", { caption: "", width: "", align: "" });
  assert.match(html(e), /^<table><tbody>/);
  // A width the model cannot hold changes nothing at all.
  const before = html(e);
  e.commands.run("table.properties", { caption: "X", width: "10em" });
  assert.equal(html(e), before);
  e.undo(); e.undo();
  assert.match(html(e), /<caption>Results<\/caption>/);
  // Outside a table the command is off.
  const out = make(`<p>x</p>${GRID}`);
  out.setSelection(caret({ path: [0], offset: 0 }));
  assert.equal(out.commands.state("table.properties").enabled, false);
});

test("the caption, width and position survive row and column changes", () => {
  const e = make(GRID);
  inCell(e, 0, 0);
  e.commands.run("table.properties", { caption: "C", width: "50%", align: "right" });
  for (const name of ["table.rowAfter", "table.columnAfter", "table.deleteRow", "table.mergeCells", "table.equalWidths"]) e.commands.run(name);
  e.commands.run("table.moveRow", { by: 1 });
  e.commands.run("table.sort", "asc");
  assert.match(html(e), /^<table style="width: 50%; margin-left: auto;"><caption>C<\/caption>/);
});

test("cell alignment: the paragraphs of the selected cells, left to right and top to bottom", () => {
  const e = make(GRID);
  inCell(e, 0, 1);
  assert.equal(e.commands.state("table.cellAlign").value, "left");
  e.commands.run("table.cellAlign", "center");
  e.commands.run("table.cellVerticalAlign", "middle");
  assert.equal(html(e), '<table><tbody><tr><td>a</td><td style="vertical-align: middle;"><p style="text-align: center;">b</p></td></tr><tr><td>c</td><td>d</td></tr></tbody></table>');
  assert.equal(e.commands.state("table.cellAlign").value, "center");
  assert.equal(e.commands.state("table.cellVerticalAlign").value, "middle");
  e.commands.run("table.cellAlign", "left");
  e.commands.run("table.cellVerticalAlign", "");
  assert.equal(html(e), "<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>");
  // Anything else changes nothing.
  e.commands.run("table.cellAlign", "middle");
  e.commands.run("table.cellVerticalAlign", "center");
  assert.equal(html(e), "<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>");
});

test("equal widths gives every column the same share", () => {
  const e = make("<table><colgroup><col style=\"width: 300px\"><col><col></colgroup><tr><td>a</td><td>b</td><td>c</td></tr></table>");
  inCell(e, 0, 0);
  e.commands.run("table.equalWidths");
  assert.match(html(e), /<colgroup><col style="width: 33.33%"><col style="width: 33.33%"><col style="width: 33.33%"><\/colgroup>/);
});

test("nested tables: table commands act on the innermost table the caret is in", () => {
  const e = make("<table><tr><td><table><tr><td>in</td></tr></table></td><td>out</td></tr></table>");
  e.setSelection(caret({ path: [0, 0, 0, 0, 0, 0, 0], offset: 0 }));
  e.commands.run("table.properties", { caption: "inner" });
  e.commands.run("table.rowAfter");
  assert.equal(html(e), "<table><tbody><tr><td><table><caption>inner</caption><tbody><tr><td>in</td></tr><tr><td></td></tr></tbody></table></td><td>out</td></tr></tbody></table>");
  // Inserting a table with the caret in a cell does not nest it: the new table follows the one the caret is in.
  const f = make("<table><tr><td>a</td></tr></table>");
  inCell(f, 0, 0);
  f.commands.run("table.insert", { rows: 1, cols: 1 });
  assert.equal(html(f), "<table><tbody><tr><td>a</td></tr></tbody></table><table><tbody><tr><td></td></tr></tbody></table><p></p>");
});

// ---- a structure check for accessibility -----------------------------------------------------------------------------------

/**
 * What a reader of the HTML needs to make sense of a table: a caption first and not empty; every header cell with a scope that matches
 * where it is (a row of headers heads columns, a header among data heads its row); every row the same width; no empty header cell.
 */
function structureProblems(markup: string): string[] {
  const problems: string[] = [];
  const els = (nodes: readonly HNode[], tag: string): HElement[] => nodes.flatMap((n) => (n.type !== "el" ? [] : n.tag === tag ? [n] : els(n.children, tag)));
  const text = (n: HNode): string => (n.type === "text" ? n.text : n.children.map(text).join(""));
  for (const table of els(parseHtml(markup, 100), "table")) {
    const first = table.children.find((n): n is HElement => n.type === "el");
    if (first?.tag !== "caption" || text(first).trim() === "") problems.push("no caption first");
    const rows = els(table.children, "tr").filter((tr) => els([tr], "table").length === 0);
    const widths = rows.map((tr) => tr.children.filter((c): c is HElement => c.type === "el" && (c.tag === "td" || c.tag === "th")).reduce((n, c) => n + Number(c.attrs.colspan ?? 1), 0));
    if (new Set(widths).size > 1) problems.push(`rows of different widths ${widths}`);
    for (const tr of rows) {
      const cells = tr.children.filter((c): c is HElement => c.type === "el" && (c.tag === "td" || c.tag === "th"));
      const want = cells.every((c) => c.tag === "th") ? "col" : "row";
      for (const th of cells.filter((c) => c.tag === "th")) {
        if (th.attrs.scope !== want) problems.push(`header "${text(th)}" has scope ${th.attrs.scope}, not ${want}`);
        if (text(th).trim() === "") problems.push("an empty header cell");
      }
    }
  }
  return problems;
}

test("a table made with the commands passes the structure check; the check finds what is missing", () => {
  const e = make("<p></p>");
  e.setSelection(caret({ path: [0], offset: 0 }));
  e.commands.run("table.insert", { rows: 3, cols: 3 });
  inCell(e, 0, 0);
  e.commands.run("table.properties", { caption: "Plot fees", headerRow: true, headerColumn: true });
  // Fill every cell so no header is empty.
  let n = 0;
  for (const path of containerPaths(e.document)) { e.setSelection(caret({ path, offset: 0 })); e.commands.run("text.insert", `t${n++}`); }
  const out = html(e);
  assert.deepEqual(structureProblems(out), [], out);
  assert.deepEqual(structureProblems("<table><tr><th>a</th><td>b</td></tr><tr><td>c</td></tr></table>"), ["no caption first", "rows of different widths 2,1", 'header "a" has scope undefined, not row']);
  // A table read from HTML with headers but no scope gets the right scope when written.
  assert.deepEqual(structureProblems(exportHtml(importHtml("<table><caption>x</caption><tr><th>A</th><th>B</th></tr><tr><th>1</th><td>2</td></tr></table>"))), []);
});
