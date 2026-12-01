import assert from "node:assert/strict";
import { test } from "node:test";
import { codeBlocks, importsOf, linkProblems, plainSources, rootVersionProblems, unknownCommands } from "./readme-checks.mjs";

const at = "https://github.com/rathkit/rte";
const v = "0.3.0-beta.1";

test("a repository link must name the tag of the package's own version", () => {
  const found = linkProblems(`[a](${at}/blob/main/docs/SUPPORT.md) [b](${at}/blob/v0.2.0-beta.0/CHANGELOG.md)`, v, () => true);
  assert.equal(found.length, 2);
  assert.match(found[0], /blob\/main\/docs\/SUPPORT\.md/);
});

test("a link at the right tag, with a heading, and the bare repository address are accepted", () => {
  assert.deepEqual(linkProblems(`<${at}> [a](${at}/blob/v${v}/docs/SUPPORT.md#x) [b](${at}/issues)`, v, () => true), []);
});

test("a link to a file that is not there at the tag fails", () => {
  const asked = [];
  const found = linkProblems(`[a](${at}/blob/v${v}/docs/NOPE.md#x)`, v, (path) => { asked.push(path); return false; });
  assert.deepEqual(asked, ["docs/NOPE.md"]);
  assert.equal(found.length, 1);
});

const status = (x) => `**Status: beta.** \`${x}\` of the packages is on npm.\n`;
const published = (x) => `They are on npm at \`${x}\` under \`next\`.\n`;

test("both status lines of the main README must name the packages' version", () => {
  assert.deepEqual(rootVersionProblems(status(v) + published(v), v), []);
  assert.equal(rootVersionProblems(status("0.2.0-beta.0") + published(v), v).length, 1);
  assert.equal(rootVersionProblems(status("0.2.0-beta.0") + published("0.2.0-beta.0"), v).length, 2);
});

test("a main README that lost a status line fails", () => {
  assert.equal(rootVersionProblems(status(v), v).length, 1);
});

const fence = "```";
const block = (lang, code) => `${fence}${lang}\n${code}\n${fence}\n`;

test("code blocks are read with their language, and an unclosed fence fails", () => {
  assert.deepEqual(codeBlocks(`# x\n\n${block("js", "a();")}\ntext\n\n${block("", "b")}`), [{ lang: "js", code: "a();" }, { lang: "", code: "b" }]);
  assert.throws(() => codeBlocks(`${fence}js\na();\n`), /not closed/);
});

test("every import of ours is found, over several lines and without names; stylesheets and others are left out", () => {
  const code = `import {\n  a,\n  b,\n} from "@rathkit/rte-core";\nimport "@rathkit/rte-element/define";\nimport "@rathkit/rte-ui/base.css";\nimport $ from "jquery";\n// import { no } from "@rathkit/rte-core";`;
  assert.deepEqual(importsOf([{ lang: "js", code }]), [`import {\n  a,\n  b,\n} from "@rathkit/rte-core";`, `import "@rathkit/rte-element/define";`]);
  assert.deepEqual(importsOf([{ lang: "jsx", code: `import { C } from '@rathkit/rte-react';\nconst x = <C />;` }]), [`import { C } from '@rathkit/rte-react';`]);
});

test("whole examples are the ones that need no framework: js blocks, without their stylesheet imports", () => {
  const js = `import { a } from "@rathkit/rte-core";\nimport "@rathkit/rte-ui/base.css";\nimport { createServer } from "node:http";\na();`;
  assert.deepEqual(plainSources([{ lang: "js", code: js }]), [`import { a } from "@rathkit/rte-core";\nimport { createServer } from "node:http";\na();`]);
  assert.deepEqual(plainSources([{ lang: "jsx", code: `import { C } from "@rathkit/rte-react";` }]), []);
  assert.deepEqual(plainSources([{ lang: "js", code: `import $ from "jquery";\n$();` }]), []);
});

test("from a page, the module script is taken and the classic script is not", () => {
  const html = `<script type="module">\n  import "@rathkit/rte-element/define";\n</script>\n<p></p>\n<script>\n  classic();\n</script>`;
  assert.deepEqual(plainSources([{ lang: "html", code: html }]), [`\n  import "@rathkit/rte-element/define";\n`]);
});

const names = new Set(["format.bold", "list.bulleted", "document.setHtml"]);

test("a command name that does not exist is reported, however it is passed or quoted", () => {
  assert.deepEqual(unknownCommands(`editor.commands.run("formt.bold")`, names), ["formt.bold"]);
  assert.deepEqual(unknownCommands(`(click)="editor()?.commands.run('formt.bold')"`, names), ["formt.bold"]);
  assert.deepEqual(unknownCommands(`editor.commands.state("format.bld"); commandState(this.editor, 'bold')`, names), ["format.bld", "bold"]);
  assert.deepEqual(unknownCommands("Run `format.bld` to do it.", names), ["format.bld"]);
  assert.deepEqual(unknownCommands("`document.setHtm`", names), ["document.setHtm"]);
});

test("real commands, file names and the page's own members are not reported", () => {
  const text = `useCommand(editor, "format.bold"); import "@rathkit/rte-ui/base.css"; \`package.json\` \`base.css\` \`document.body\` \`list.bulleted\``;
  assert.deepEqual(unknownCommands(text, names), []);
});

test("a quoted name with a misspelled space is reported too", () => {
  assert.deepEqual(unknownCommands("`formt.bold` and `lists.bulleted`", names), ["formt.bold", "lists.bulleted"]);
  assert.deepEqual(unknownCommands("`commands.run` `toolbar.items` `editor.setHtml` `style.theme` `light.css` `README.md`", names), []);
});

test("a fence the reader would skip or misread fails, so nothing goes unchecked", () => {
  for (const readme of [
    `${fence}js title="page.js"\na();\n${fence}\n`,
    "~~~js\na();\n~~~\n",
    `- item\n\n  ${fence}js\n  a();\n  ${fence}\n`,
    `\`${fence}js\na();\n\`${fence}\n`,
  ]) assert.throws(() => codeBlocks(readme), /fence/, JSON.stringify(readme));
  assert.throws(() => codeBlocks(block("javascript", "a();")), /javascript/);
});
