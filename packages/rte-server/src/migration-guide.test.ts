// The server code in docs/MIGRATION.md, run as it is written there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const guide = readFileSync(new URL("../../../docs/MIGRATION.md", import.meta.url), "utf8");
const block = /```js\n\/\/ sample app: save\n([\s\S]*?)```/.exec(guide)?.[1] ?? "";

test("the guide's save function stores the editor's form of old markup and leaves nothing that runs", async () => {
  assert.match(block, /cleanHtml/);
  // The package's own name points at its source here (the tests run before it is built).
  const code = block.replace('"@rathkit/rte-server/clean"', JSON.stringify(pathToFileURL(join(import.meta.dirname, "clean/index.ts")).href));
  const { forStorage } = (await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`)) as { forStorage: (body: string) => string };
  assert.equal(forStorage("<center>Hello <b>team</b></center><p>Second<font color=\"red\"> line</font></p>"), '<p>Hello <strong>team</strong></p><p>Second<span style="color: red;"> line</span></p>');
  assert.equal(forStorage('<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">go</a>'), "<p>Hi</p><p>go</p>");
});
