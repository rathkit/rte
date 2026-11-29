// Runs the sample server in docs/SERVER.md as it is written there, and calls every route.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const docs = readFileSync(new URL("../../../docs/SERVER.md", import.meta.url), "utf8");
const section = docs.slice(docs.indexOf("## A sample server"));
const sample = /```js\n([\s\S]*?)```/.exec(section)?.[1] ?? "";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

test("the sample server in docs/SERVER.md runs and answers on every route", async () => {
  assert.match(sample, /createServer/);
  // The package's own names point at its sources here (the tests run before it is built).
  const code = sample
    .replace('"@rathkit/rte-server/clean"', JSON.stringify(pathToFileURL(join(import.meta.dirname, "clean/index.ts")).href))
    .replace('"@rathkit/rte-server"', JSON.stringify(pathToFileURL(join(import.meta.dirname, "index.ts")).href))
    .replace('"@rathkit/rte-core/svg"', JSON.stringify(import.meta.resolve("@rathkit/rte-core/svg")));
  const dir = mkdtempSync(join(tmpdir(), "rte-sample-"));
  writeFileSync(join(dir, "server.mjs"), code);
  const child = spawn(process.execPath, ["server.mjs"], { cwd: dir, env: { ...process.env, PORT: "0", RTE_TOKEN: "t" }, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d; });
  try {
    const base = await new Promise<string>((resolve, reject) => {
      let out = "";
      child.stdout.on("data", (d) => {
        out += d;
        const m = /listening on (\S+)/.exec(out);
        if (m) resolve(m[1] as string);
      });
      child.on("exit", (status) => reject(new Error(`the sample exited (${status}): ${stderr}`)));
    });
    const auth = { authorization: "Bearer t" };

    const up = await fetch(`${base}/rte/uploads`, { method: "POST", body: PNG, headers: { "content-type": "image/png", ...auth } });
    assert.equal(up.status, 201);
    const { url, key } = (await up.json()) as { url: string; key: string };
    assert.equal(url, `/rte/uploads/${key}`);
    assert.deepEqual(readdirSync(join(dir, "uploads")), [key], "stored in the uploads folder");
    // An <img> sends no Authorization header, so the image must load without one.
    const got = await fetch(`${base}${url}`);
    assert.equal(got.status, 200);
    assert.deepEqual(new Uint8Array(await got.arrayBuffer()), PNG);

    assert.equal((await fetch(`${base}/rte/uploads`, { method: "POST", body: PNG, headers: { "content-type": "image/png" } })).status, 401);

    const link = await fetch(`${base}/rte/link-check`, { method: "POST", body: JSON.stringify({ url: `${base}/` }), headers: { "content-type": "application/json", ...auth } });
    assert.equal(((await link.json()) as { reason: string }).reason, "blocked");

    const doc = await fetch(`${base}/documents`, { method: "POST", body: '<p onclick="x()">Hi<script>x()</script></p>', headers: auth });
    assert.equal(await doc.text(), "<p>Hi</p>");
    assert.equal((await fetch(`${base}/documents`, { method: "POST", body: "<p>x</p>" })).status, 401);
  } finally {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
