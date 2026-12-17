import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import { importBlocks, importHtml, importText } from "./import.ts";
import { safeUrl } from "./url.ts";
import type { Doc } from "./model.ts";
import { defaultPaste } from "./paste.ts";

const load = (html: string): string => exportHtml({ blocks: importBlocks(html, { keepEmptyBlocks: true }) });
const paste = (html: string): string => exportHtml({ blocks: importBlocks(html, { styles: "semantic" }) });

test("attributes outside the allow-list are dropped", () => {
  assert.equal(load('<p onclick="x()" id="i" data-x="1">a</p>'), '<p id="i">a</p>', "an id is the paragraph's anchor");
  assert.equal(load('<p onclick="x()" id="1 bad" data-x="1">a</p>'), "<p>a</p>", "an id that is not a safe name is dropped");
});

test("script-capable addresses never become links, however they are disguised", () => {
  for (const href of ["JaVaScRiPt:alert(1)", "java&#9;script:alert(1)", "vbscript:x", " \tjavascript:x", "data:text/html,x", "file:///etc/passwd"]) {
    assert.equal(load(`<a href="${href}">x</a>`), "<p>x</p>", href);
  }
  assert.equal(load('<a href="https://x.test/">x</a>'), '<p><a href="https://x.test/">x</a></p>');
  assert.equal(load('<a href="#top">x</a><a href="mailto:a@b.test">m</a>'), '<p><a href="#top">x</a><a href="mailto:a@b.test">m</a></p>');
  assert.equal(load('<a href="C:\\Users\\someone\\a.docx">x</a>'), "<p>x</p>");
});

test("an address behind a Unicode space is checked as it will be used, after the space is trimmed (found by the fuzzer)", () => {
  for (const space of ["&#x2006;", "&#xa0;", "&#x205f;", "&#x3000;", "&#xfeff;"]) {
    assert.equal(load(`<a href="${space}javascript:alert(1)">x</a>`), "<p>x</p>", space);
    assert.equal(load(`<a href="${space}file:///etc/passwd">x</a>`), "<p>x</p>", space);
  }
  assert.equal(safeUrl("\u2006javascript:alert(1)", new Set(["https"])), undefined);
  assert.equal(safeUrl("\u2006https://x.test/", new Set(["https"])), "https://x.test/");
});

test("scripts, styles and document furniture produce nothing", () => {
  assert.equal(load("<script>1</script><style>p{}</style><link rel=stylesheet href=x><meta charset=x><base href=x>"), "");
  assert.equal(load('<iframe src="https://x.test"></iframe><object data="x"></object><embed src="x">'), "");
});

test("svg and math flatten to their text, unknown elements unwrap", () => {
  assert.equal(load("<svg><circle/></svg><math><mi>x</mi></math>"), "<p>x</p>");
  assert.equal(load("<h1>h</h1><h7>x</h7><custom-el>c</custom-el>"), "<h1>h</h1><p>xc</p>");
});

test("structure is repaired by reading content as flow", () => {
  assert.equal(load("<p>a<div>d</div></p>"), "<p>a</p><p>d</p>");
  assert.equal(load("<DIV><P>a<BR>b</P></DIV>"), "<p>a<br>b</p>");
  assert.equal(load("<table><tr><td>a<td>b<tr><td>c</table>"), "<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td></td></tr></tbody></table>");
});

test("styles: allow-list keeps color, drops position and unknown properties", () => {
  assert.equal(load('<p style="position:fixed;color:red">a</p>'), "<p>a</p>");
  assert.equal(load('<p>a <span style="color:red;position:fixed;background:url(x)">b</span></p>'), '<p>a <span style="color: red;">b</span></p>');
  assert.equal(load('<font color="red" size="3" face="Arial">f</font>'), '<p><span style="color: red;">f</span></p>');
  assert.equal(load('<p style="text-align:center">a</p>'), '<p style="text-align: center;">a</p>');
});

test("paste keeps meaning and drops presentation", () => {
  assert.equal(paste('<b style="color:red">B</b><script>1</script><span onclick="x()">S</span>'), "<p><strong>B</strong>S</p>");
  assert.equal(paste('<div style="font-family:Verdana"><h2>Web</h2><p style="color:blue">x</p></div>'), "<h2>Web</h2><p>x</p>");
  assert.equal(paste('<span style="font-weight:700;font-style:italic;text-decoration:underline">t</span>'), "<p><strong><em><u>t</u></em></strong></p>");
});

test("an underline on a link is the link's styling, not a mark", () => {
  assert.equal(paste('<a href="https://x.test" style="text-decoration:underline">x</a>'), '<p><a href="https://x.test">x</a></p>');
});

test("a link without a usable address is plain text", () => {
  assert.equal(paste('<a target="_blank">x</a>'), "<p>x</p>");
});

test("plain text: blank line is a paragraph, single break is a line break, spaces kept", () => {
  assert.equal(exportHtml({ blocks: importText("l1\nl2\n\nl4") }), "<p>l1<br>l2</p><p>l4</p>");
  assert.equal(exportHtml({ blocks: importText("a\r\n\r\n  b <c> & d") }), "<p>a</p><p>&nbsp; b &lt;c&gt; &amp; d</p>");
  assert.deepEqual(importText("  \n\n "), []);
});

test("lists nest, keep explicit markers and starts", () => {
  // The marker a depth would show anyway is dropped. A different one is kept.
  assert.equal(load('<ul><li>one<ul style="list-style-type:circle"><li>sub</li></ul></li><li>two</li></ul>'), "<ul><li>one<ul><li>sub</li></ul></li><li>two</li></ul>");
  assert.equal(load('<ul><li>one<ul style="list-style-type:square"><li>sub</li></ul></li></ul>'), '<ul><li>one<ul style="list-style-type: square;"><li>sub</li></ul></li></ul>');
  assert.equal(load('<ol start="3"><li>x</li></ol>'), '<ol start="3"><li>x</li></ol>');
  assert.equal(load('<ol type="A" start="2"><li>x</li></ol>'), '<ol start="2" style="list-style-type: upper-alpha;"><li>x</li></ol>');
  assert.equal(load("<ol><li>one</li></ol>"), "<ol><li>one</li></ol>");
});

test("a list placed directly inside a list nests under the item before it", () => {
  assert.equal(load("<ul><li>a</li><ul><li>b</li></ul><li>c</li></ul>"), "<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>");
});

test("one-item lists with levels merge into one nested list", () => {
  const docs = '<ul><li aria-level="1">a</li></ul><ul><li aria-level="2">b</li></ul><ul><li aria-level="2">c</li></ul><ul><li aria-level="1">d</li></ul>';
  assert.equal(load(docs), "<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>");
  const numbered = '<ol start="5"><li data-aria-level="1" data-listid="3">x</li></ol><ol start="6"><li data-aria-level="1" data-listid="3">y</li></ol>';
  assert.equal(load(numbered), '<ol start="5"><li>x</li><li>y</li></ol>');
  // Two ordinary neighbouring lists are not merged.
  assert.equal(load("<ul><li>a</li></ul><ol><li>b</li></ol>"), "<ul><li>a</li></ul><ol><li>b</li></ol>");
});

test("images: raster data and remote addresses are kept, everything else is dropped", () => {
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ";
  assert.equal(load(`<img src="${png}" width="32" height="32" alt="a">`), `<p><img src="${png}" alt="a" width="32" height="32"></p>`);
  assert.equal(load('<img src="https://x.test/a.png">'), '<p><img src="https://x.test/a.png"></p>');
  assert.equal(load('<img src="data:image/svg+xml;base64,PHN2Zz4=">'), "");
  assert.equal(load('<img src="data:image/png;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">'), "", "declared type is not trusted");
  assert.equal(load('<img src="file:///C:/Users/someone/clip_image001.png">'), "");
  assert.equal(load('<img src="x" onerror="alert(1)">'), '<p><img src="x"></p>');
});

test("whitespace collapses like a browser and entities decode", () => {
  assert.equal(load("<p>  a \n  b&nbsp;&nbsp;c &amp; &#169; &copy; &lt;</p>"), "<p>a b&nbsp;&nbsp;c &amp; © © &lt;</p>");
  assert.equal(load("<p>a</p>\n  <p>b</p>"), "<p>a</p><p>b</p>");
});

test("a line break at the end of a block survives export and import (found by the property tests)", () => {
  // A browser shows no line for a last <br>, and the importer reads one as padding; so a break the text ends with is written twice.
  const ending: Doc = { blocks: [{ type: "p", content: [{ type: "text", text: "a", marks: [] }, { type: "br" }] }, { type: "h", level: 2, content: [{ type: "br" }] }] };
  assert.equal(exportHtml(ending), "<p>a<br><br></p><h2><br><br></h2>");
  assert.deepEqual(importHtml(exportHtml(ending)), ending);
  assert.equal(exportHtml(importHtml("<p>a<br>b</p>")), "<p>a<br>b</p>");
});

test("a space at the end of one run and another at the start of the next both survive export and import (found by the property tests)", () => {
  const spaced: Doc = { blocks: [{ type: "p", content: [{ type: "text", text: "x ", marks: [{ type: "italic" }] }, { type: "text", text: " two", marks: [] }] }] };
  assert.equal(exportHtml(spaced), "<p><em>x </em>&nbsp;two</p>");
  assert.equal(exportHtml(importHtml(exportHtml(spaced))), exportHtml(spaced));
});

test("an empty first paragraph in a list item survives export and import (found by the property tests)", () => {
  const html = "<ul><li><p></p><p>a</p></li></ul>";
  assert.equal(exportHtml(importHtml(html)), html);
});

test("a row that only a cell from above reaches into survives export and import (found by the property tests)", () => {
  const html = '<table><tbody><tr><td rowspan="3">a</td></tr><tr></tr><tr></tr></tbody></table>';
  assert.equal(exportHtml(importHtml(html)), html);
  assert.equal(exportHtml(importHtml("<table><tbody><tr><td>a</td></tr><tr></tr></tbody></table>")), "<table><tbody><tr><td>a</td></tr></tbody></table>", "an empty row nothing reaches into still goes");
});

test("a numbered list that starts at 1 is written without a start (found by the property tests)", () => {
  const doc: Doc = { blocks: [{ type: "ol", start: 1, items: [{ content: [{ type: "text", text: "a", marks: [] }], children: [] }] }] };
  assert.equal(exportHtml(doc), "<ol><li>a</li></ol>");
});

test("empty blocks are kept on load, written without padding, and dropped on paste", () => {
  assert.equal(load("<p></p><p><br></p><p>a</p>"), "<p></p><p></p><p>a</p>");
  assert.equal(paste("<p></p><p><br></p><p>a</p>"), "<p>a</p>");
  assert.equal(exportHtml(importHtml("")), "<p></p>");
});

test("a table keeps spans, pads short rows and has real header cells", () => {
  const html = '<table><tr><th colspan="2">h</th></tr><tr><td>a</td></tr><tr><td rowspan="2">x</td><td>y</td></tr><tr><td>z</td></tr></table>';
  assert.equal(load(html),
    '<table><tbody><tr><th scope="col" colspan="2">h</th></tr><tr><td>a</td><td></td></tr><tr><td rowspan="2">x</td><td>y</td></tr><tr><td>z</td></tr></tbody></table>');
});

test("load then save is stable", () => {
  const messy = '<div><p style="text-align:right">a <b>b<i>c</i></b> <a href="https://x.test">d</a></p><ul><li>x<ol start="2"><li>y</li></ol></li></ul><blockquote><p>q</p></blockquote><pre>l1\n l2</pre><hr></div>';
  const once = load(messy);
  assert.equal(load(once), once);
});

test("a mark given twice by one element is one mark", () => {
  assert.equal(paste('<strong style="font-weight:600">x</strong>'), "<p><strong>x</strong></p>");
});

test("bold inside a heading is dropped; headings are bold already", () => {
  assert.equal(paste('<h1><span style="font-weight:700">T</span></h1>'), "<h1>T</h1>");
});

test("table rows that arrive without their table are read as a table", () => {
  assert.equal(paste("<!--StartFragment--><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr><!--EndFragment-->"),
    "<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td></td></tr></tbody></table>");
});

test("an explicit style beats the tag: a bold wrapper with normal weight is not bold", () => {
  assert.equal(paste('<b style="font-weight:normal"><span style="font-weight:700">a</span> b</b>'), "<p><strong>a</strong> b</p>");
  assert.equal(paste('<strong>a <span style="font-weight:400">b</span></strong>'), "<p><strong>a </strong>b</p>");
  assert.equal(paste('<em style="font-style:normal">a</em>'), "<p>a</p>");
});

test("a different list kind at the same level starts a new list", () => {
  const html = '<ul><li aria-level="1">a</li></ul><ol><li aria-level="1">b</li></ol><ol><li aria-level="2">c</li></ol>';
  assert.equal(load(html), "<ul><li>a</li></ul><ol><li>b<ol><li>c</li></ol></li></ol>");
});

test("bold set on a table cell or row applies to the cell's text", () => {
  assert.equal(paste('<table><tr style="font-weight:bold"><td>h</td></tr><tr><td style="font-weight:bold">b</td><td>c</td></tr></table>'),
    "<table><tbody><tr><td><strong>h</strong></td><td></td></tr><tr><td><strong>b</strong></td><td>c</td></tr></tbody></table>");
});

test("a preformatted wrapper that holds a table is not code", () => {
  assert.equal(paste("<pre><table><tr><td>a</td></tr></table></pre>"), "<table><tbody><tr><td>a</td></tr></tbody></table>");
});

test("a paragraph that declares itself a heading is a heading", () => {
  assert.equal(paste('<p role="heading" aria-level="2"><span style="font-weight:bold">T</span></p><p>b</p>'), "<h2>T</h2><p>b</p>");
});

test("underline inside a link is the link's styling even when the link's address was dropped", () => {
  assert.equal(paste('<a href="file:///C:/x.docx"><span style="text-decoration:underline">word</span></a>'), "<p>word</p>");
});

test("a trailing non-breaking space on pasted content is dropped; on loaded content it is kept", () => {
  assert.equal(paste('<p>One<span class="EOP">&nbsp;</span></p><p>Two&nbsp;&nbsp;</p>'), "<p>One</p><p>Two</p>");
  assert.equal(load("<p>Two&nbsp;</p>"), "<p>Two&nbsp;</p>");
});

test("spaces that Safari rewrote as non-breaking are plain spaces again, and only when the markup is Safari's", () => {
  const safari = (inner: string): string => `<p style="-webkit-text-stroke-width: 0px;">${inner}</p>`;
  assert.equal(paste(safari("<span>real&nbsp;</span><b>paste</b><span>&nbsp;now</span>")), "<p>real <strong>paste</strong> now</p>");
  assert.equal(paste(safari("10&nbsp;km and Mr.&nbsp;Smith and a&nbsp;&nbsp;b")), "<p>10&nbsp;km and Mr.&nbsp;Smith and a&nbsp;&nbsp;b</p>");
  // Not Safari's markup: nothing is touched.
  assert.equal(paste("<p><span>real&nbsp;</span><b>paste</b></p>"), "<p>real&nbsp;<strong>paste</strong></p>");
});

test("definition lists import as terms and details, with or without wrapper divs", () => {
  assert.equal(load("<dl><dt>Term</dt><dd>Detail <b>one</b></dd><dt>Two</dt></dl>"), "<dl><dt>Term</dt><dd>Detail <strong>one</strong></dd><dt>Two</dt></dl>");
  assert.equal(load("<dl><div><dt>A</dt><dd>b</dd></div><div><dt>C</dt><dd>d</dd></div></dl>"), "<dl><dt>A</dt><dd>b</dd><dt>C</dt><dd>d</dd></dl>");
  // An entry holding a list cannot be an entry; the content is kept as plain blocks.
  assert.equal(load("<dl><dt>A</dt><dd><ul><li>x</li></ul></dd></dl>"), "<p>A</p><ul><li>x</li></ul>");
  assert.equal(load("<dl></dl><p>x</p>"), "<p>x</p>");
});

test("a pasted link that starts with a host name gets a scheme; a loaded one is kept as written", () => {
  const pasted = (href: string): string => exportHtml({ blocks: defaultPaste({ html: `<p><a href="${href}">x</a></p>` }) });
  const www = ["www", "example", "com"].join(".");
  assert.equal(pasted(`${www}/a`), `<p><a href="https://${www}/a">x</a></p>`);
  assert.equal(pasted("example.com"), '<p><a href="https://example.com">x</a></p>');
  assert.equal(pasted(" Example.org:8080/x?y=1#z"), '<p><a href="https://Example.org:8080/x?y=1#z">x</a></p>');
  // Addresses that do not start with a host name are left as they were.
  for (const href of ["#top", "/a", "./a", "../a", "a/b", "?q=1", "page.html", "notes.pdf", "mailto:a@example.com", "https://x.test/", "//x.test/a"]) {
    assert.equal(pasted(href), `<p><a href="${href}">x</a></p>`, href);
  }
  assert.equal(load('<a href="www.example.com">x</a>'), '<p><a href="www.example.com">x</a></p>');
});

test("the empty zero-height row a word processor adds to size misaligned columns is left out", () => {
  const sizing = "<![if !supportMisalignedColumns]><tr height=0><td width=10 style='border:none'></td><td width=20 style='border:none'></td></tr><![endif]>";
  const expected = '<table><tbody><tr><td colspan="2">a</td></tr><tr><td>b</td><td>c</td></tr></tbody></table>';
  assert.equal(paste(`<table><tr><td colspan=2>a</td></tr><tr><td>b</td><td>c</td></tr>${sizing}</table>`), expected);
  assert.equal(load(`<table><tr><td colspan=2>a</td></tr><tr><td>b</td><td>c</td></tr>${sizing}</table>`), expected);
  // A zero-height row with something in it is content, and an ordinary empty row is kept.
  assert.ok(paste("<table><tr><td>a</td></tr><tr height=0><td>b</td></tr></table>").includes("<td>b</td>"));
  assert.equal(load("<table><tr><td>a</td></tr><tr><td></td></tr></table>"), "<table><tbody><tr><td>a</td></tr><tr><td></td></tr></tbody></table>");
});

test("mark is a highlight, in every profile, and survives a round trip (#35)", () => {
  assert.equal(load("<p>a <mark>b</mark> c</p>"), "<p>a <mark>b</mark> c</p>");
  assert.equal(paste("<p>a <mark>b</mark> c</p>"), "<p>a <mark>b</mark> c</p>");
  assert.equal(load("<p><strong><mark>b</mark></strong></p>"), "<p><strong><mark>b</mark></strong></p>");
  assert.equal(load('<p><mark style="background: red" class="x" onclick="y()">b</mark></p>'), "<p><mark>b</mark></p>", "no attribute is kept");
});

test("q is written as quoted text, and the other extra inline elements stay as they were (#35)", () => {
  assert.equal(load("<p>He said <q>hello</q>.</p>"), "<p>He said “hello”.</p>");
  assert.equal(load("<p><q><em>hi</em></q></p>"), "<p>“<em>hi</em>”</p>");
  assert.equal(load("<p><abbr title=\"x\">HTML</abbr> <small>s</small> <kbd>k</kbd> <cite>c</cite> <del>d</del> <ins>i</ins></p>"), "<p>HTML s <code>k</code> <em>c</em> <s>d</s> <u>i</u></p>");
});
