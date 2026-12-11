// The editor's upload flow against this upload server over a real connection: the address and size come back, a cancel reaches the
// server, and a failure can be retried. (The editor is used from its source.)
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createEngine } from "../../packages/rte-core/src/core.ts";
import { exportHtml } from "../../packages/rte-core/src/export.ts";
import { images } from "../../packages/rte-core/src/images/plugin.ts";
import { startUploadServer } from "./server.mjs";

const servers = [];
after(async () => { for (const s of servers) await s.close(); });
const png = (width, height) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(b);
  b.write("IHDR", 12, "latin1");
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return new File([b], "cat.png", { type: "image/png" });
};
const until = async (done) => { for (let i = 0; i < 400 && !done(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(done(), "timed out"); };

const setup = async (query = "") => {
  const server = await startUploadServer();
  servers.push(server);
  const engine = createEngine({ onWarning: () => undefined });
  engine.use(images({
    upload: async (file, { signal, onProgress }) => {
      const res = await fetch(`${server.url}/uploads${query}`, { method: "POST", body: file, signal, headers: { "content-type": file.type, "x-file-name": file.name } });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error.code);
      onProgress(1);
      return { ...body, url: `${server.url}${body.url}` };
    },
  }));
  const uploads = () => engine.commands.state("image.upload").value.uploads;
  return { server, engine, uploads, html: () => exportHtml(engine.document) };
};

test("an uploaded image goes in with the address and the size the server read, and the address serves it", async () => {
  const { server, engine, html } = await setup();
  assert.equal(engine.commands.run("image.upload", { file: png(30, 20) }), true);
  await until(() => /<img/.test(html()));
  const match = /<img src="([^"]+)" width="30" height="20">/.exec(html());
  assert.ok(match, html());
  const got = await fetch(match[1]);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.equal(server.stats.stored, 1);
});

test("cancelling during the delay inserts nothing, and the server sees the request end", async () => {
  const { server, engine, uploads, html } = await setup("?delay=3000");
  engine.commands.run("image.upload", { file: png(5, 5) });
  await until(() => uploads().length === 1 && server.stats.started === 1);
  engine.commands.run("image.upload.cancel", { id: uploads()[0].id });
  await until(() => server.stats.aborted === 1);
  assert.equal(html(), "<p></p>");
  assert.deepEqual(uploads(), []);
  assert.equal(server.stats.stored, 0);
});

test("a failure is shown with its reason and a retry sends the same file again", async () => {
  const { server, engine, uploads, html } = await setup("?failOnce=503");
  engine.commands.run("image.upload", { file: png(7, 9) });
  await until(() => uploads()[0]?.status === "failed");
  assert.equal(uploads()[0].error, "failed");
  assert.equal(engine.commands.run("image.upload.retry", { id: uploads()[0].id }), true);
  await until(() => /<img/.test(html()));
  assert.match(html(), /width="7" height="9"/);
  assert.equal(server.stats.started, 2);
  assert.deepEqual(uploads(), []);
});
