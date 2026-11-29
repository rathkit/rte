// The link checker against a real server on 127.0.0.1. By default loopback is refused, so the tests that need an answer allow
// 127.0.0.1 alone through the `isAllowedAddress` hook; everything else keeps the default rules. No test leaves the machine.
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { isPublicAddress } from "./addresses.ts";
import { checkLink, type LinkCheckOptions } from "./links.ts";

let server: Server;
let port = 0;
let origin = "";
const seen: { method: string; url: string; host: string }[] = [];

before(async () => {
  server = createServer((req, res) => {
    seen.push({ method: req.method ?? "", url: req.url ?? "", host: req.headers.host ?? "" });
    const path = req.url ?? "/";
    if (path === "/ok") { res.writeHead(200, { "content-type": "text/plain" }); res.end("x".repeat(100_000)); return; }
    if (path === "/missing") { res.writeHead(404); res.end(); return; }
    if (path === "/no-head") { res.writeHead(req.method === "HEAD" ? 405 : 200); res.end(); return; }
    if (path === "/hop1") { res.writeHead(301, { location: "/hop2" }); res.end(); return; }
    if (path === "/hop2") { res.writeHead(302, { location: `${origin}/ok` }); res.end(); return; }
    if (path === "/loop") { res.writeHead(302, { location: "/loop" }); res.end(); return; }
    if (path === "/to-metadata") { res.writeHead(302, { location: "http://169.254.169.254/latest/meta-data/" }); res.end(); return; }
    if (path === "/to-v6-loopback") { res.writeHead(302, { location: `http://[::1]:${port}/ok` }); res.end(); return; }
    if (path === "/to-internal-name") { res.writeHead(302, { location: `http://internal.test:${port}/ok` }); res.end(); return; }
    if (path === "/to-file") { res.writeHead(302, { location: "file:///etc/passwd" }); res.end(); return; }
    if (path === "/slow") { setTimeout(() => { res.writeHead(200); res.end(); }, 3000); return; }
    if (path === "/big-headers") { res.writeHead(200, { "x-big": "a".repeat(20_000) }); res.end(); return; }
    res.writeHead(500);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
  origin = `http://127.0.0.1:${port}`;
});
after(() => { server.closeAllConnections(); server.close(); });

/** Loopback 127.0.0.1 allowed, nothing else beyond the defaults; test names resolve here, others refuse. */
const allowLocal = (): LinkCheckOptions => ({
  ports: [port],
  isAllowedAddress: (a) => a === "127.0.0.1" || isPublicAddress(a),
  resolve: async (name) => {
    if (name === "pinned.test") return [{ address: "127.0.0.1", family: 4 }];
    if (name === "internal.test") return [{ address: "10.0.0.1", family: 4 }];
    if (name === "mixed.test") return [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.2", family: 4 }];
    throw new Error("no such name");
  },
});

test("by default, loopback and every way of writing it is refused without connecting", async () => {
  const before = seen.length;
  for (const url of [
    `${origin}/ok`, `http://localhost:${port}/ok`, `http://127.1:${port}/ok`, `http://0x7f.1:${port}/ok`, `http://2130706433:${port}/ok`,
    `http://0177.0.0.1:${port}/ok`, `http://[::1]:${port}/ok`, `http://[::ffff:127.0.0.1]:${port}/ok`, `http://[::ffff:7f00:1]:${port}/ok`,
    `http://0:${port}/ok`, `http://0.0.0.0:${port}/ok`,
  ]) {
    const result = await checkLink(url, { ports: [port] });
    assert.equal(result.reason, "blocked", url);
    assert.equal(result.ok, false);
  }
  assert.equal(seen.length, before, "nothing reached the server");
});

test("private, link-local and metadata addresses are refused, as literals and as names", async () => {
  for (const url of ["http://10.0.0.1/", "http://192.168.1.1/", "http://172.16.0.1/", "http://169.254.169.254/latest/meta-data/", "http://100.64.0.1/", "http://[fe80::1]/", "http://[fd00::1]/"]) {
    assert.equal((await checkLink(url)).reason, "blocked", url);
  }
  assert.equal((await checkLink(`http://internal.test:${port}/`, allowLocal())).reason, "blocked");
  assert.equal((await checkLink(`http://mixed.test:${port}/`, allowLocal())).reason, "blocked", "one private address refuses the name");
});

test("addresses that are not http or https, carry credentials, or use another port are refused", async () => {
  for (const [url, reason] of [
    ["ftp://example.com/", "invalid-url"], ["file:///etc/passwd", "invalid-url"], ["javascript:alert(1)", "invalid-url"],
    ["gopher://127.0.0.1:6379/_", "invalid-url"], ["http://u:pw@example.com/", "invalid-url"], ["http://user@example.com/", "invalid-url"], ["not a url", "invalid-url"],
    [`http://example.com/${"a".repeat(3000)}`, "invalid-url"], ["http://example.com:22/", "blocked"], ["http://example.com:6379/", "blocked"],
  ] as const) {
    assert.equal((await checkLink(url)).reason, reason, url);
  }
});

test("an allowed address that answers: ok, an error status, and a HEAD that is refused tried again as GET", async () => {
  const ok = await checkLink(`${origin}/ok`, allowLocal());
  assert.deepEqual(ok, { url: `${origin}/ok`, ok: true, status: 200, finalUrl: `${origin}/ok`, redirects: 0, reason: "ok" });
  assert.equal(seen.at(-1)?.method, "HEAD");
  const missing = await checkLink(`${origin}/missing`, allowLocal());
  assert.deepEqual([missing.ok, missing.status, missing.reason], [false, 404, "http-error"]);
  const noHead = await checkLink(`${origin}/no-head`, allowLocal());
  assert.deepEqual([noHead.ok, noHead.status], [true, 200]);
  assert.deepEqual(seen.slice(-2).map((s) => s.method), ["HEAD", "GET"]);
});

test("the connection goes to the address that was checked, with the name in the Host header", async () => {
  const result = await checkLink(`http://pinned.test:${port}/ok`, allowLocal());
  assert.equal(result.reason, "ok");
  assert.equal(seen.at(-1)?.host, `pinned.test:${port}`);
});

test("redirects are followed and every hop is checked again", async () => {
  const chain = await checkLink(`${origin}/hop1`, allowLocal());
  assert.deepEqual([chain.reason, chain.redirects, chain.finalUrl], ["ok", 2, `${origin}/ok`]);
  for (const path of ["/to-metadata", "/to-v6-loopback", "/to-internal-name"]) {
    const before = seen.length;
    const result = await checkLink(`${origin}${path}`, allowLocal());
    assert.equal(result.reason, "blocked", path);
    assert.equal(result.redirects, 1, path);
    assert.equal(seen.length, before + 1, `${path}: only the first hop was sent`);
  }
  assert.equal((await checkLink(`${origin}/to-file`, allowLocal())).reason, "invalid-url");
  const loop = await checkLink(`${origin}/loop`, { ...allowLocal(), maxRedirects: 3 });
  assert.deepEqual([loop.reason, loop.redirects], ["too-many-redirects", 3]);
});

test("one deadline covers the check, and oversized headers are not read", async () => {
  const started = Date.now();
  const slow = await checkLink(`${origin}/slow`, { ...allowLocal(), timeoutMs: 300 });
  assert.equal(slow.reason, "timeout");
  assert.ok(Date.now() - started < 2000, "it stopped at the deadline");
  assert.equal((await checkLink(`${origin}/big-headers`, allowLocal())).reason, "unreachable");
  assert.equal((await checkLink(`http://nothing.test:${port}/`, allowLocal())).reason, "unreachable", "a name that does not resolve");
});
