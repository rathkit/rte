import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import type { Engine } from "../engine.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { lists } from "../lists/index.ts";
import { exportMarkdown, parseMarkdown } from "../markdown/index.ts";
import type { CodeBlock } from "../model.ts";
import { extractSelection } from "../edit.ts";
import { caret } from "../path.ts";
import { codeEngine, type CodeOptions } from "./plugin.ts";
import { highlightHtml, tokenize } from "./tokenize.ts";

const make = (html: string, options?: CodeOptions, withLists = false): Engine => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: () => undefined });
  if (withLists) e.use(lists());
  e.use(codeEngine(options));
  return e;
};
const code = (e: Engine, path = [0]): CodeBlock => {
  let blocks = e.document.blocks;
  let block = blocks[path[0] as number];
  for (const n of path.slice(1)) block = (block as { blocks: typeof blocks }).blocks[n];
  return block as CodeBlock;
};
const key = (e: Engine, k: string, shiftKey = false): boolean => e.handleKey({ key: k, shiftKey, ctrlKey: false, metaKey: false, altKey: false });

test("the language is read from language-x or lang-x on the pre or its code, and written back on the code", () => {
  const doc = importHtml('<pre><code class="hljs language-JS">let a = 1;</code></pre><pre class="lang-python">x = 1</pre><pre>plain</pre>');
  assert.deepEqual(doc.blocks.map((b) => (b as CodeBlock).lang), ["js", "python", undefined]);
  assert.equal(exportHtml(doc), '<pre><code class="language-js">let a = 1;</code></pre><pre><code class="language-python">x = 1</code></pre><pre>plain</pre>');
  assert.deepEqual(importHtml(exportHtml(doc)), doc);
});

test("a class that is not a safe language name is not read", () => {
  const doc = importHtml('<pre><code class="language-a&quot;b language-">x</code></pre><pre class="language-x&lt;y">y</pre><pre class="mylang-js">z</pre>');
  assert.deepEqual(doc.blocks.map((b) => (b as CodeBlock).lang), [undefined, undefined, undefined]);
});

test("export escapes a language set by hand that is not a safe name", () => {
  assert.equal(exportHtml({ blocks: [{ type: "pre", text: "a", lang: 'x"><script>' }] }), '<pre><code class="language-x&quot;&gt;&lt;script&gt;">a</code></pre>');
});

test("Markdown fences carry the language both ways", () => {
  const doc = parseMarkdown("```TypeScript extra\nlet a\n```\n");
  assert.equal((doc[0] as CodeBlock).lang, "typescript");
  assert.equal(exportMarkdown({ blocks: [{ type: "pre", text: "x", lang: "js" }] }), "```js\nx\n```");
});

test("code.language sets and clears the language in one undo step, only from the host's list", () => {
  const e = make("<pre>let a</pre><p>text</p>", { languages: [{ value: "js", label: "JS" }] });
  e.setSelection(caret({ path: [0], offset: 2 }));
  assert.deepEqual(e.commands.state("code.language"), { enabled: true, active: false, value: "" });
  assert.equal(e.commands.run("code.language", "python"), false);
  assert.equal(e.commands.run("code.language", "JS"), true);
  assert.equal(code(e).lang, "js");
  assert.equal(e.commands.state("code.language").value, "js");
  assert.equal(e.commands.run("code.language", ""), true);
  assert.equal("lang" in code(e), false);
  e.undo();
  assert.equal(code(e).lang, "js");
  e.setSelection(caret({ path: [1], offset: 0 }));
  assert.equal(e.commands.state("code.language").enabled, false);
  assert.equal(e.commands.run("code.language", "js"), false);
});

test("editing, splitting a selection out and toggling keep the language", () => {
  const e = make('<pre><code class="language-js">let a = 1;\nlet b = 2;</code></pre>');
  e.setSelection(caret({ path: [0], offset: 3 }));
  e.commands.run("code.indent");
  assert.equal(code(e).lang, "js");
  const part = extractSelection(e.document, { anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } });
  assert.equal((part[0] as CodeBlock).lang, "js");
});

test("Tab indents at the caret and Shift+Tab outdents the line", () => {
  const e = make("<pre>ab\ncd</pre>");
  e.setSelection(caret({ path: [0], offset: 4 }));
  assert.equal(key(e, "Tab"), true);
  assert.equal(code(e).text, "ab\nc  d");
  assert.deepEqual(e.selection.focus, { path: [0], offset: 6 });
  e.setSelection(caret({ path: [0], offset: 3 }));
  key(e, "Tab");
  assert.equal(code(e).text, "ab\n  c  d");
  assert.equal(key(e, "Tab", true), true);
  assert.equal(code(e).text, "ab\nc  d");
  assert.deepEqual(e.selection.focus, { path: [0], offset: 3 });
  // Nothing left to outdent: the key is still taken, and nothing changes.
  assert.equal(key(e, "Tab", true), true);
  assert.equal(code(e).text, "ab\nc  d");
});

test("Tab and Shift+Tab with lines selected indent and outdent each of them, and the selection follows", () => {
  const e = make("<pre>one\ntwo\nthree\nfour</pre>", { indent: "\t" });
  // From inside "two" to the start of "four": "four" is not touched.
  e.setSelection({ anchor: { path: [0], offset: 5 }, focus: { path: [0], offset: 14 } });
  key(e, "Tab");
  assert.equal(code(e).text, "one\n\ttwo\n\tthree\nfour");
  assert.deepEqual([e.selection.anchor.offset, e.selection.focus.offset], [6, 16]);
  key(e, "Tab", true);
  assert.equal(code(e).text, "one\ntwo\nthree\nfour");
  assert.deepEqual([e.selection.anchor.offset, e.selection.focus.offset], [5, 14]);
  e.undo();
  assert.equal(code(e).text, "one\n\ttwo\n\tthree\nfour");
});

test("outdent takes away at most one step of spaces or one tab", () => {
  const e = make("<pre>      a\n\tb\n c</pre>", { indent: "    " });
  e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 13 } });
  key(e, "Tab", true);
  assert.equal(code(e).text, "  a\nb\nc");
});

test("outside a code block Tab is left to the list plugin and the browser; tab: false leaves it alone everywhere", () => {
  const e = make("<ul><li>a</li><li>b</li></ul><p>x</p>", {}, true);
  e.setSelection(caret({ path: [0, 1], offset: 0 }));
  assert.equal(key(e, "Tab"), true);
  assert.equal(e.document.blocks.length, 2);
  e.setSelection(caret({ path: [1], offset: 0 }));
  assert.equal(key(e, "Tab"), false);
  const off = make("<pre>a</pre>", { tab: false });
  off.setSelection(caret({ path: [0], offset: 0 }));
  assert.equal(key(off, "Tab"), false);
});

test("the picker is a select in the main toolbar, with plain text first", () => {
  const e = make("<pre>a</pre>", { languages: [{ value: "rust", label: "Rust" }] });
  const item = e.ui.items("toolbar.main").find((i) => i.id === "code-language");
  assert.ok(item && item.kind === "select");
  assert.deepEqual(item.options, [{ value: "", label: "Plain text" }, { value: "rust", label: "Rust" }]);
  assert.equal(e.ui.items("toolbar.floating").some((i) => i.id === "code-copy"), false);
  assert.equal(make("<pre>a</pre>", { copy: true }).ui.items("toolbar.floating").some((i) => i.id === "code-copy"), true);
});

test("the built-in tokenizer finds comments, strings, numbers and keywords, and knows nothing of other languages", () => {
  const text = 'const a = "x"; // note\nreturn 0x1f + classy;';
  const got = tokenize(text, "js").map((t) => `${t.kind}:${text.slice(t.from, t.to)}`);
  assert.deepEqual(got, ["keyword:const", 'string:"x"', "comment:// note", "keyword:return", "number:0x1f"]);
  assert.deepEqual(tokenize(text, "cobol"), []);
  const py = 'def f(x):\n    return """doc""" # done';
  assert.deepEqual(tokenize(py, "python").map((t) => t.kind), ["keyword", "keyword", "string", "comment"]);
  const html = '<a href="x" data-y=1>"text" &amp;</a><!-- c -->';
  assert.deepEqual(tokenize(html, "html").map((t) => `${t.kind}:${html.slice(t.from, t.to)}`),
    ["tag:<a", "attribute:href", 'string:"x"', "attribute:data-y", "attribute:1", "tag:>", "literal:&amp;", "tag:</a", "tag:>", "comment:<!-- c -->"]);
  const json = '{"a": [1, true, "s"]}';
  assert.deepEqual(tokenize(json, "json").map((t) => t.kind), ["attribute", "number", "literal", "string"]);
  const css = "a { color: #fff; margin: 2px; } @media x {}";
  assert.deepEqual(tokenize(css, "css").map((t) => `${t.kind}:${css.slice(t.from, t.to)}`), ["attribute:color", "number:#fff", "attribute:margin", "number:2px", "keyword:@media"]);
  const sh = 'if [ "$x" ]; then echo ${HOME} # c\nfi';
  assert.deepEqual(tokenize(sh, "sh").map((t) => t.kind), ["keyword", "string", "keyword", "literal", "comment", "keyword"]);
});

test("the tokenizer stays linear on text built to make a regular expression backtrack", () => {
  const long = `"${"\\".repeat(20000)}${"/*".repeat(20000)}${"<a ".repeat(20000)}`;
  const start = performance.now();
  for (const lang of ["js", "python", "css", "json", "sh", "html"]) tokenize(long, lang);
  assert.ok(performance.now() - start < 2000);
});

test("highlightHtml escapes the text and wraps tokens in classes, skipping tokens it cannot use", () => {
  assert.equal(highlightHtml('a < "b"', "js"), 'a &lt; <span class="rte-code-string">&quot;b&quot;</span>');
  const bad = () => [{ from: 0, to: 1, kind: "x y" }, { from: 2, to: 1, kind: "a" }, { from: 1, to: 2, kind: "ok" }, { from: 1, to: 3, kind: "ok" }];
  assert.equal(highlightHtml("<>&", "x", bad), '&lt;<span class="rte-code-ok">&gt;</span>&amp;');
});
