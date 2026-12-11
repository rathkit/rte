import assert from "node:assert/strict";
import { after, test } from "node:test";
import { sniff, startUploadServer } from "./server.mjs";

const png = (width = 3, height = 2, extra = 0) => {
  const b = Buffer.alloc(33 + extra);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(b);
  b.write("IHDR", 12, "latin1");
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
};
const servers = [];
const start = async (options) => { const s = await startUploadServer(options); servers.push(s); return s; };
after(async () => { for (const s of servers) await s.close(); });
const post = (s, body, query = "", headers = {}) => fetch(`${s.url}/uploads${query}`, { method: "POST", body, headers: { "x-file-name": "a.png", ...headers } });

test("a PNG is stored, its size is read from the file, and the address serves the same bytes", async () => {
  const s = await start();
  const res = await post(s, png(30, 20));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.width, 30);
  assert.equal(body.height, 20);
  assert.match(body.url, /^\/uploads\/[0-9a-f]{24}\.png$/);
  const got = await fetch(`${s.url}${body.url}`);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.equal(got.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), png(30, 20));
  assert.equal((await fetch(`${s.url}/uploads/${"0".repeat(24)}.png`)).status, 404);
  assert.equal((await fetch(`${s.url}/uploads/..%2f..%2fetc`)).status, 404);
});

test("the type is sniffed from the bytes, whatever the request says", () => {
  assert.equal(sniff(Buffer.from("GIF89a\x05\x00\x07\x00", "latin1"))?.height, 7);
  assert.equal(sniff(Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "latin1"))?.type, "image/webp");
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 9, 0, 12, 1, 1, 0, 0, 0]);
  assert.deepEqual([sniff(jpeg)?.width, sniff(jpeg)?.height], [12, 9]);
  assert.equal(sniff(Buffer.from("<svg></svg>")), undefined);
});

test("a type that is not an image is refused with 415, whatever the content-type says", async () => {
  const s = await start();
  const res = await post(s, Buffer.from("<script>alert(1)</script>"), "", { "content-type": "image/png" });
  assert.equal(res.status, 415);
  assert.equal((await res.json()).error.code, "unsupported-type");
  assert.equal(s.stats.stored, 0);
});

test("a body over the limit is refused with 413", async () => {
  const s = await start({ maxBytes: 1000 });
  const res = await post(s, png(1, 1, 5000));
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error.code, "too-large");
});

test("fail answers with the status asked for, failOnce only the first time a file name is sent", async () => {
  const s = await start();
  assert.equal((await post(s, png(), "?fail=503")).status, 503);
  assert.equal((await post(s, png(), "?fail=503")).status, 503);
  assert.equal((await post(s, png(), "?failOnce=502")).status, 502);
  assert.equal((await post(s, png(), "?failOnce=502")).status, 201);
  assert.equal((await post(s, png(), "?failOnce=502", { "x-file-name": "other.png" })).status, 502);
});

test("delay holds the answer, and a client that gives up is counted", async () => {
  const s = await start();
  const t = Date.now();
  assert.equal((await post(s, png(), "?delay=120")).status, 201);
  assert.ok(Date.now() - t >= 110);
  const controller = new AbortController();
  const pending = fetch(`${s.url}/uploads?delay=5000`, { method: "POST", body: png(), signal: controller.signal, headers: { "x-file-name": "x.png" } }).catch(() => "aborted");
  await new Promise((r) => setTimeout(r, 100));
  controller.abort();
  assert.equal(await pending, "aborted");
  for (let i = 0; i < 100 && s.stats.aborted === 0; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(s.stats.aborted, 1);
});

test("cross-origin requests are allowed from 127.0.0.1 pages only", async () => {
  const s = await start();
  const ok = await fetch(`${s.url}/uploads`, { method: "OPTIONS", headers: { origin: "http://127.0.0.1:5173" } });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
  const no = await fetch(`${s.url}/uploads`, { method: "OPTIONS", headers: { origin: "https://example.test" } });
  assert.equal(no.status, 403);
  assert.equal(no.headers.get("access-control-allow-origin"), null);
  const answer = await post(s, png(), "", { origin: "https://example.test" });
  assert.equal(answer.headers.get("access-control-allow-origin"), null);
});

test("with a prefix, only that path is the server's", async () => {
  const { createUploadHandler } = await import("./server.mjs");
  const h = createUploadHandler({ prefix: "/__uploads" });
  assert.equal(await h.handle({ url: "/uploads", method: "GET", headers: {} }, {}), false);
  assert.equal(await h.handle({ url: "/other", method: "GET", headers: {} }, {}), false);
});

test("drip reads the body slowly and still stores it whole", async () => {
  const s = await start();
  const t = Date.now();
  const res = await post(s, png(4, 4, 200_000), "?drip=1");
  assert.equal(res.status, 201);
  assert.ok(Date.now() - t >= 30, "it took a while");
  assert.equal(s.store.size, 1);
});
