// The handler on a real node:http server on a free port, driven over real connections.
import { sanitizeSvg } from "@rathkit/rte-core/svg";
import assert from "node:assert/strict";
import { createServer, request, type Server } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createRateLimiter } from "./ratelimit.ts";
import { createRequestHandler, type ServerOptions } from "./server.ts";
import { memoryStorage } from "./storage.ts";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

const servers: Server[] = [];
async function start(options: ServerOptions): Promise<string> {
  const server = createServer(createRequestHandler(options));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
after(() => { for (const s of servers) { s.closeAllConnections(); s.close(); } });

let base = "";
const errors: unknown[] = [];
before(async () => {
  base = await start({ storage: memoryStorage(), sanitizeSvg, maxUploadBytes: 1000, onError: (e) => errors.push(e) });
});

const upload = (body: Uint8Array | string, type: string | undefined, url = `${base}/uploads`, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(url, { method: "POST", body, headers: { ...(type ? { "content-type": type } : {}), ...headers } });
const code = async (res: Response): Promise<string> => ((await res.json()) as { error: { code: string } }).error.code;

test("a PNG is stored under a name the server makes, and served back with safe headers", async () => {
  const res = await upload(PNG, "image/png", `${base}/uploads?name=../../evil.html`, { "x-filename": "../../evil.html" });
  assert.equal(res.status, 201);
  const body = (await res.json()) as { url: string; key: string; type: string; size: number };
  assert.match(body.key, /^[0-9a-f]{32}\.png$/);
  assert.equal(body.url, `/uploads/${body.key}`);
  assert.deepEqual([body.type, body.size], ["image/png", PNG.length]);
  const got = await fetch(`${base}${body.url}`);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.equal(got.headers.get("x-content-type-options"), "nosniff");
  assert.match(got.headers.get("content-security-policy") ?? "", /sandbox/);
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), PNG);
  const head = await fetch(`${base}${body.url}`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), String(PNG.length));
});

test("a type that is not an image, or bytes that are not the type claimed, are refused", async () => {
  for (const [bytes, type] of [
    [PNG, "image/gif"], [PNG, "text/html"], [PNG, "application/octet-stream"], [PNG, undefined],
    [new TextEncoder().encode("<html><script>alert(1)</script></html>"), "image/png"],
    [new TextEncoder().encode("GIF89a<script>"), "image/png"],
  ] as const) {
    const res = await upload(bytes, type);
    assert.equal(res.status, 415, String(type));
    assert.equal(await code(res), "unsupported");
  }
  const jpg = await upload(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]), "image/jpg");
  assert.equal(jpg.status, 201, "image/jpg is read as image/jpeg");
});

test("SVG is stored only as the cleaner's copy, and refused when it cannot be cleaned or there is no cleaner", async () => {
  const res = await upload('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><rect width="2" height="2"/></svg>', "image/svg+xml");
  assert.equal(res.status, 201);
  const { url } = (await res.json()) as { url: string };
  assert.match(url, /\.svg$/);
  const got = await fetch(`${base}${url}`);
  const text = await got.text();
  assert.equal(got.headers.get("content-type"), "image/svg+xml");
  assert.match(got.headers.get("content-security-policy") ?? "", /default-src 'none'.*sandbox/);
  assert.doesNotMatch(text, /onload|script/);
  assert.match(text, /<rect/);
  for (const bad of ["<html><body>hi</body></html>", '<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg">&x;</svg>', "not xml"]) {
    const r = await upload(bad, "image/svg+xml");
    assert.equal(r.status, 415, bad);
  }
  const plain = await start({ storage: memoryStorage() });
  const r = await upload('<svg xmlns="http://www.w3.org/2000/svg"/>', "image/svg+xml", `${plain}/uploads`);
  assert.equal(r.status, 415);
});

test("an oversized body is refused: by its Content-Length before it is read, and by counting when sent in chunks", async () => {
  const big = new Uint8Array(1001);
  big.set(PNG);
  const res = await upload(big, "image/png");
  assert.equal(res.status, 413);
  assert.equal(await code(res), "too-large");

  // Chunked, with no Content-Length: the server counts and stops. The answer is a 413, or the connection is closed on the sender.
  const status = await new Promise<number | string>((resolve) => {
    const req = request(`${base}/uploads`, { method: "POST", headers: { "content-type": "image/png", "transfer-encoding": "chunked" } }, (r) => { r.resume(); resolve(r.statusCode ?? 0); });
    req.on("error", (e: NodeJS.ErrnoException) => resolve(e.code ?? "error"));
    req.write(PNG);
    const timer = setInterval(() => { if (!req.destroyed) req.write(new Uint8Array(400)); }, 5);
    req.on("close", () => clearInterval(timer));
    setTimeout(() => { clearInterval(timer); req.end(); }, 300);
  });
  assert.ok(status === 413 || status === "ECONNRESET" || status === "EPIPE", String(status));

  // A Content-Length that is not a number is refused (by node:http's own parser, before the handler runs).
  const lying = await new Promise<string>((resolve) => {
    const socket = connect(Number(new URL(base).port), "127.0.0.1", () => {
      socket.write(`POST /uploads HTTP/1.1\r\nHost: x\r\nContent-Type: image/png\r\nContent-Length: abc\r\nConnection: close\r\n\r\n`);
    });
    let out = "";
    socket.on("data", (d) => { out += d.toString(); });
    socket.on("close", () => resolve(out));
    socket.on("error", () => resolve(out));
  });
  assert.match(lying, /^HTTP\/1\.1 400/, "a Content-Length that is not a number");
  assert.equal(errors.length, 0, "no error reached onError");
});

test("an empty body is refused as a bad request", async () => {
  for (const type of ["image/png", "image/svg+xml"]) {
    const res = await upload(new Uint8Array(), type);
    assert.equal(res.status, 400, type);
    assert.equal(await code(res), "bad-request");
  }
});

test("reading: only keys the server makes name a file; traversal of every spelling is a 404", async () => {
  const paths = [
    "/uploads/../package.json", "/uploads/..%2fpackage.json", "/uploads/%2e%2e%2fpackage.json", "/uploads/%2e%2e/%2e%2e/etc/passwd",
    "/uploads/..\\package.json", "/uploads/..%5cpackage.json", "/uploads/x.png%00", "/uploads/0123456789abcdef0123456789abcdef.png",
    "/uploads/0123456789abcdef0123456789abcdef.png/..", "/uploads/", "/uploads//etc/passwd", "/uploads/0123456789ABCDEF0123456789ABCDEF.png",
  ];
  for (const path of paths) {
    const raw = await new Promise<string>((resolve) => {
      const socket = connect(Number(new URL(base).port), "127.0.0.1", () => socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
      let out = "";
      socket.on("data", (d) => { out += d.toString(); });
      socket.on("close", () => resolve(out));
    });
    assert.match(raw, /^HTTP\/1\.1 (404|400)/, path);
  }
});

test("wrong methods, unknown routes and a link check that is off answer with their codes", async () => {
  const get = await fetch(`${base}/uploads`);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get("allow"), "POST");
  assert.equal(await code(get), "method-not-allowed");
  assert.equal((await fetch(`${base}/nothing`)).status, 404);
  assert.equal((await fetch(`${base}/link-check`, { method: "POST" })).status, 404, "off unless asked for");
  const del = await fetch(`${base}/uploads/0123456789abcdef0123456789abcdef.png`, { method: "DELETE" });
  assert.equal(del.status, 405);
});

test("authorize, rate limit, and a base path", async () => {
  const url = await start({
    storage: memoryStorage(),
    basePath: "/api/rte/",
    authorize: (req, action) => req.headers.authorization === "Bearer t" && action !== "link-check",
    rateLimit: createRateLimiter({ limit: 2 }),
    linkCheck: true,
  });
  assert.equal((await upload(PNG, "image/png", `${url}/uploads`, { authorization: "Bearer t" })).status, 404, "the base path is needed");
  const denied = await upload(PNG, "image/png", `${url}/api/rte/uploads`);
  assert.equal(denied.status, 401);
  assert.equal(await code(denied), "unauthorized");
  const ok = await upload(PNG, "image/png", `${url}/api/rte/uploads`, { authorization: "Bearer t" });
  assert.equal(ok.status, 201);
  assert.match(((await ok.json()) as { url: string }).url, /^\/api\/rte\/uploads\/[0-9a-f]{32}\.png$/);
  assert.equal((await upload(PNG, "image/png", `${url}/api/rte/uploads`, { authorization: "Bearer t" })).status, 201);
  const limited = await upload(PNG, "image/png", `${url}/api/rte/uploads`, { authorization: "Bearer t" });
  assert.equal(limited.status, 429);
  assert.equal(await code(limited), "rate-limited");
  const link = await fetch(`${url}/api/rte/link-check`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer t" }, body: '{"url":"http://127.0.0.1/"}' });
  assert.equal(link.status, 401, "authorize is told the action");
});

test("CORS: another origin is refused unless listed; a listed one gets headers and a preflight", async () => {
  assert.equal((await upload(PNG, "image/png", `${base}/uploads`, { origin: "https://evil.example" })).status, 403);
  assert.equal((await upload(PNG, "image/png", `${base}/uploads`, { origin: "null" })).status, 403);
  assert.equal((await upload(PNG, "image/png", `${base}/uploads`, { origin: base })).status, 201, "the server's own origin");
  const url = await start({ storage: memoryStorage(), cors: { origins: ["https://app.example"], credentials: true, headers: ["Authorization"] } });
  const pre = await fetch(`${url}/uploads`, { method: "OPTIONS", headers: { origin: "https://app.example", "access-control-request-method": "POST" } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "https://app.example");
  assert.equal(pre.headers.get("access-control-allow-credentials"), "true");
  assert.equal(pre.headers.get("access-control-allow-methods"), "POST");
  assert.equal(pre.headers.get("access-control-allow-headers"), "Content-Type, Authorization");
  const res = await upload(PNG, "image/png", `${url}/uploads`, { origin: "https://app.example" });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://app.example");
  assert.equal(res.headers.get("vary"), "Origin");
  const other = await fetch(`${url}/uploads`, { method: "OPTIONS", headers: { origin: "https://other.example" } });
  assert.equal(other.status, 403);
  assert.equal(other.headers.get("access-control-allow-origin"), null);
});

test("a storage that fails answers storage-failed and tells onError, without the details", async () => {
  const seen: unknown[] = [];
  const url = await start({ storage: { put: async () => { throw new Error("disk /secret/path full"); }, get: async () => undefined }, onError: (e) => seen.push(e) });
  const res = await upload(PNG, "image/png", `${url}/uploads`);
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.match(text, /storage-failed/);
  assert.doesNotMatch(text, /secret/);
  assert.equal(seen.length, 1);
});

test("the link-check route: JSON in, a result out, and the private network refused", async () => {
  const url = await start({ linkCheck: { timeoutMs: 2000 } });
  const ask = (body: string, type = "application/json"): Promise<Response> => fetch(`${url}/link-check`, { method: "POST", headers: { "content-type": type }, body });
  const res = await ask(JSON.stringify({ url: url + "/" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { url: url + "/", ok: false, status: null, finalUrl: null, redirects: 0, reason: "blocked" });
  assert.equal((await ask("{}")).status, 400);
  assert.equal((await ask("not json")).status, 400);
  assert.equal((await ask('{"url":"http://x"}', "text/plain")).status, 415);
  assert.equal((await ask(JSON.stringify({ url: "http://a/" + "x".repeat(9000) }))).status, 413);
});
