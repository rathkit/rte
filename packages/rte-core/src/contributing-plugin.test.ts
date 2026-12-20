// The sample plugin and its test in CONTRIBUTING.md, run as they are written there.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const guide = readFileSync(new URL("../../../CONTRIBUTING.md", import.meta.url), "utf8");
const block = (name: string): string => new RegExp("```ts\\n// " + name + "\\n([\\s\\S]*?)```").exec(guide)?.[1] ?? assert.fail(`CONTRIBUTING.md has no block "${name}"`);

test("the sample plugin and its test in CONTRIBUTING.md pass as written", () => {
  const dir = mkdtempSync(join(tmpdir(), "rte-plugin-"));
  try {
    // The package's own name points at its source here.
    const core = JSON.stringify(pathToFileURL(join(import.meta.dirname, "index.ts")).href);
    writeFileSync(join(dir, "shout.ts"), block("sample plugin"));
    writeFileSync(join(dir, "shout.test.ts"), block("sample plugin test").replace('"@rathkit/rte-core"', core));
    // A test run inside this one would report to this one, not print.
    const { NODE_TEST_CONTEXT: _context, ...env } = process.env;
    const run = spawnSync(process.execPath, ["--test", join(dir, "shout.test.ts")], { encoding: "utf8", env });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /shout upper-cases the selection/);
    // The plugin imports types only, so it needs nothing at run time.
    for (const line of block("sample plugin").split("\n").filter((l) => /^\s*import\b/.test(l))) assert.match(line, /^import type /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
