// Runs the code of the recipes in docs/recipes that is marked `js run:<id>`: each block is written to a file next to the built packages, run
// with Node, and followed by the checks below, which say what the recipe has to show. A recipe block that has no checks here fails, so
// no recipe has code that nothing runs, and a check without a block fails too.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { recipeBlocks } from "./recipes.mjs";

const packages = resolve(import.meta.dirname, "../packages");

/** What each block has to show, written after it (its names are in scope). */
export const checks = {
  "custom-plugin": `
    assert.equal(exportHtml(engine.document), "<p>2026-12-20</p>");
    assert.ok(engine.keymap.list().some((b) => b.command === "acme.today.insert"));
    assert.equal(engine.ui.items("toolbar.main").some((i) => i.id === "acme.today"), true);
  `,
  "custom-plugin-use": `
    assert.equal(exportHtml(engine.document), "<p></p>");
    engine.commands.run("acme.today.insert");
    assert.equal(exportHtml(engine.document), "<p>2026-12-20</p>");
    engine.commands.run("history.undo");
    assert.equal(exportHtml(engine.document), "<p></p>");
  `,
  "guide-plain-text": `assert.equal(text, "1 < 2\\nnext");`,
  "upload-server": `server.close();`,
  "upload-client": `
    for (let i = 0; i < 300 && !/<img/.test(exportHtml(engine.document)); i++) await new Promise((r) => setTimeout(r, 20));
    const html = exportHtml(engine.document);
    assert.match(html, new RegExp('<img src="' + origin + '/rte/uploads/[0-9a-f]{32}\\.png" alt="A dot">'));
    assert.equal((await fetch(/src="([^"]+)"/.exec(html)[1])).status, 200, "the address serves the file");
    const refused = await fetch(origin + "/rte/uploads", { method: "POST", body: file, headers: { "content-type": "image/png" } });
    assert.equal(refused.status, 401, "no token, no upload");
    server.close();
  `,
  "server-rendering": `
    assert.equal(stored, "<p>Hello <strong>world</strong></p><p>x</p>"); // the script is gone, and the link keeps its words but not its address
    assert.equal(page, '<article class="note"><p>Hello <strong>world</strong></p><p>x</p></article>');
    assert.equal(again, stored, "reading it again changes nothing");
    assert.equal(cleanHtml(stored), stored, "cleaning clean HTML changes nothing");
  `,
  "theming-contrast": `
    assert.ok(onSurface > 4.5 && text > 4.5, "the example accent passes: " + onSurface.toFixed(2));
    assert.ok(Math.abs(contrast("#000000", "#ffffff") - 21) < 1e-9, "black on white is 21:1");
    assert.ok(Math.abs(contrast("#767676", "#ffffff") - 4.54) < 0.01, "the known 4.54:1 gray");
  `,
  "custom-plugin-repair": `
    assert.equal(exportHtml(engine.document), "<p>one!</p><p>two</p><p>three</p>");
    engine.commands.run("history.undo");
    // the edit and the repair were one step
    assert.equal(exportHtml(engine.document), "<p>one</p><p>two</p><p>three</p><p>four</p><p>five</p>");
  `,
};

/** Code put before a block (its names are the page's: the things a page has and the recipe does not show). */
export const before = {
  "upload-server": `process.env.RTE_TOKEN = "secret";`,
  "upload-client": `
    const bytes = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(bytes);
    bytes.write("IHDR", 12, "latin1");
    bytes.writeUInt32BE(30, 16);
    bytes.writeUInt32BE(20, 20);
    const file = new File([bytes], "dot.png", { type: "image/png" });
  `,
};
/** Blocks that run first, in the same file: a block that uses the names of another. */
export const needs = { "upload-client": ["upload-server"] };

const blocks = recipeBlocks().filter((b) => b.mode === "run");

test("every runnable recipe block has checks, and every check has a block", () => {
  assert.deepEqual(blocks.map((b) => b.id).sort(), Object.keys(checks).sort());
});

for (const block of blocks) {
  test(`recipe ${block.recipe}: ${block.id}`, () => {
    const work = mkdtempSync(join(tmpdir(), "rte-recipe-"));
    try {
      mkdirSync(join(work, "node_modules/@rathkit"), { recursive: true });
      for (const dir of readdirSync(packages)) symlinkSync(join(packages, dir), join(work, "node_modules/@rathkit", dir));
      writeFileSync(join(work, "package.json"), '{ "type": "module" }\n');
      const earlier = (needs[block.id] ?? []).map((id) => `${before[id] ?? ""}\n${blocks.find((b) => b.id === id).code}`).join("\n");
      // Imports first (they are hoisted anyway), then what the blocks before it made.
      const source = `import assert from "node:assert/strict";\n${earlier}\n${before[block.id] ?? ""}\n${block.code}\n${checks[block.id] ?? ""}\n`;
      writeFileSync(join(work, "recipe.mjs"), source);
      try {
        execFileSync(process.execPath, ["recipe.mjs"], { cwd: work, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 60_000 });
      } catch (error) {
        assert.fail(`${block.id} failed:\n${String(error.stderr ?? error).split("\n").slice(0, 12).join("\n")}`);
      }
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
}
