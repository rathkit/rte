import assert from "node:assert/strict";
import { test } from "node:test";
import { exportText } from "./edit.ts";
import { importHtml } from "./import.ts";

test("exportText gives the words, one line to a block, with table cells apart by tabs", () => {
  const doc = importHtml("<h1>Title</h1><p>one <strong>two</strong><br>three</p><ul><li>a</li><li>b</li></ul><table><tr><td>c</td><td>d</td></tr></table><hr><p>1 &lt; 2</p>");
  assert.equal(exportText(doc), "Title\none two\nthree\na\nb\nc\td\n1 < 2");
});

test("exportText of an empty document is empty", () => {
  assert.equal(exportText(importHtml("")), "");
});
