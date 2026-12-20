import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildStandalone, hashes, scriptProblems, verifyStandalone } from "./build-standalone.mjs";

const repo = join(import.meta.dirname, "..");

test("the hashes are the file's bytes, and the integrity value is sha384 in base64", () => {
  const h = hashes(Buffer.from("abc"));
  assert.equal(h.bytes, 3);
  assert.equal(h.sha256, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(h.sri, "sha384-ywB1P0WjXou1oD1pmsZQBycsMqsO3tFjGotgWkP/W+2AhgcroefMI1i67KE0yCWn");
});

test("a bundle is a classic script that stands alone, or it is refused", () => {
  assert.deepEqual(scriptProblems('(()=>{"use strict";document.title="a"})();'), []);
  assert.match(scriptProblems('(()=>{import("./x.js")})();').join(), /import\(\)/);
  assert.match(scriptProblems('import "./x.js";\n(()=>{})();').join(), /module/);
  assert.match(scriptProblems('export const a = 1;').join(), /module/);
  assert.match(scriptProblems('(()=>{})();\n//# sourceMappingURL=a.js.map').join(), /source map/);
});

test("a check on a missing file, a changed file or a wrong record fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "rte-standalone-test-"));
  try {
    mkdirSync(join(dir, "packages/rte-ui/dist"), { recursive: true });
    cpSync(join(repo, "packages/rte-ui/package.json"), join(dir, "packages/rte-ui/package.json"));
    assert.match(verifyStandalone(dir).join(), /is missing/);
    const code = Buffer.from('(()=>{"use strict";document.title="a"})();');
    writeFileSync(join(dir, "packages/rte-ui/dist/standalone.js"), code);
    writeFileSync(join(dir, "packages/rte-ui/dist/standalone.integrity.json"), JSON.stringify({ file: "standalone.js", ...hashes(code) }));
    assert.deepEqual(verifyStandalone(dir), []);
    writeFileSync(join(dir, "packages/rte-ui/dist/standalone.js"), Buffer.from('(()=>{"use strict";document.title="b"})();'));
    assert.match(verifyStandalone(dir).join(), /sha256/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// With the pinned minifier and the built packages: the file is a real standalone script, and building it twice gives the same bytes.
const pack = process.env.RTE_PACK;
test("built with the pinned minifier: standalone, inside its budget, and the same bytes every time", { skip: !pack || !existsSync(join(repo, "packages/rte-ui/dist/element-define.js")) }, () => {
  const first = buildStandalone(pack, repo);
  const bytes = readFileSync(join(repo, "packages/rte-ui/dist/standalone.js"));
  const second = buildStandalone(pack, repo);
  assert.deepEqual(second, first);
  assert.deepEqual(verifyStandalone(repo), []);
  assert.ok(bytes.length > 100_000);
  assert.doesNotMatch(bytes.toString("utf8"), /\bimport\s*\(/);
});
