// Runs the files a live example shows beside its snippet (`files` in examples/*.js). They use the built packages, so this is part of
// `pnpm check:recipes`, after the build, and not of the tools' own tests, which run before it.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { loadExamples } from "./examples.mjs";

const packages = resolve(import.meta.dirname, "../packages");

const freePort = () => new Promise((done) => {
  const probe = createServer().listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => done(port));
  });
});

/** What each file has to do when it is run, by example and file name. */
const checks = {
  async "upload/server.js"(code) {
    const work = mkdtempSync(join(tmpdir(), "rte-example-"));
    let server;
    let exited;
    try {
      mkdirSync(join(work, "node_modules/@rathkit"), { recursive: true });
      for (const name of ["rte-core", "rte-server"]) symlinkSync(join(packages, name), join(work, "node_modules/@rathkit", name));
      writeFileSync(join(work, "server.mjs"), code);
      const port = await freePort();
      let said = "";
      let gone = false;
      server = spawn(process.execPath, ["server.mjs"], { cwd: work, env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "ignore", "pipe"] });
      server.stderr.on("data", (text) => { said += text; });
      // Listened for from the start: a server that stops by itself is seen, and is not waited for at the end.
      exited = new Promise((done) => server.once("close", () => { gone = true; done(); }));
      const png = new Uint8Array(33);
      png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 30, 0, 0, 0, 20]);
      // The request the snippet makes.
      const send = () => fetch(`http://127.0.0.1:${port}/rte/uploads`, { method: "POST", body: new File([png], "dot.png", { type: "image/png" }) });
      let response;
      for (let i = 0; i < 200 && !response && !gone; i++) response = await send().catch(() => new Promise((done) => setTimeout(done, 50)));
      assert.ok(response, `the server did not answer: ${said.slice(0, 600) || "it said nothing"}`);
      assert.equal(response.status, 201);
      const { url } = await response.json();
      assert.match(url, /^\/rte\/uploads\//);
      assert.equal((await fetch(`http://127.0.0.1:${port}${url}`)).status, 200, "the address serves the picture");
    } finally {
      server?.kill();
      await exited;
      rmSync(work, { recursive: true, force: true });
    }
  },
};

const files = (await loadExamples()).flatMap(({ id, module }) => (module.files ?? []).map((f) => ({ key: `${id}/${f.name}`, code: f.code })));

test("every file an example shows has a check, and every check has a file", () => {
  assert.deepEqual(files.map((f) => f.key).sort(), Object.keys(checks).sort());
});

for (const { key, code } of files) test(`${key} runs`, { timeout: 30_000 }, () => checks[key]?.(code));
