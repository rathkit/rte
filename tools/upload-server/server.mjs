// A small upload server for the image upload checks. It is a test tool, not the reference server (that is @rathkit/rte-server): it keeps
// files in memory, sniffs their type from the first bytes, reads width and height from the file, and has switches to make it slow or
// fail on request, so the editor's progress, cancel and retry can be driven against a real connection.
//
//   POST /uploads        raw body, `content-type` and `x-file-name` headers  ->  201 {"url","width","height"}
//   GET  /uploads/<id>   the stored file, with `x-content-type-options: nosniff`
// Query switches on the POST: ?delay=<ms> waits before answering (one of 100, 120, 200, 300, 400, 500, 600, 800, 1000, 2000, 3000, 5000, 10000), ?fail=<status> always fails, ?failOnce=<status> fails the first time
// a file name is sent, ?drip=1 reads the body slowly (so a request that is large enough reports progress more than once).
// Errors are {"error":{"code"}}: too-large (413), unsupported-type (415), bad-request (400), failed (the status asked for).
// Binds to 127.0.0.1 only; allows cross-origin requests only from http://127.0.0.1:<port>.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

const DELAYS = [100, 120, 200, 300, 400, 500, 600, 800, 1000, 2000, 3000, 5000, 10000];
const ORIGIN = /^http:\/\/127\.0\.0\.1:\d+$/;

/** The image type and size, from the first bytes of a file: PNG, JPEG, GIF or WebP; anything else is undefined. */
export function sniff(bytes) {
  const b = bytes;
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: "image/png", ext: "png", width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length >= 10 && b.toString("latin1", 0, 3) === "GIF") return { type: "image/gif", ext: "gif", width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return { type: "image/webp", ext: "webp" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { type: "image/jpeg", ext: "jpg", height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
    return { type: "image/jpeg", ext: "jpg" };
  }
  return undefined;
}

/**
 * The request handler. `handle(req, res)` answers a request for `<prefix>/uploads...` and returns true, or returns false for any other path.
 * `store` holds the files; `stats` counts what the tests want to know (requests started, finished, aborted by the client).
 */
export function createUploadHandler(options = {}) {
  const prefix = options.prefix ?? "";
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const store = new Map();
  const stats = { started: 0, stored: 0, aborted: 0 };
  const seen = new Set();

  const send = (req, res, status, body, extra = {}) => {
    const origin = req.headers.origin;
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...(origin && ORIGIN.test(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : {}), ...extra });
    res.end(JSON.stringify(body));
  };
  const fail = (req, res, status, code) => send(req, res, status, { error: { code } });

  const post = (req, res, query) => {
    stats.started++;
    const name = String(req.headers["x-file-name"] ?? "");
    // Only these waits are offered: the value is chosen from the list, not used as it was sent.
    const delay = DELAYS.find((d) => d === Number(query.get("delay"))) ?? 0;
    const chunks = [];
    let size = 0;
    let finished = false;
    let timer;
    res.on("close", () => { if (!finished) { stats.aborted++; clearTimeout(timer); } });
    const answer = (status, body) => { finished = true; send(req, res, status, body); };
    const drip = query.get("drip") === "1";
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= maxBytes) chunks.push(chunk);
      if (drip) { req.pause(); setTimeout(() => req.resume(), 15); }
    });
    req.on("error", () => undefined);
    req.on("end", () => {
      const respond = () => {
        const failing = Number(query.get("fail")) || (query.get("failOnce") && !seen.has(name) ? Number(query.get("failOnce")) : 0);
        if (query.get("failOnce")) seen.add(name);
        if (failing) return answer(failing, { error: { code: "failed" } });
        if (size > maxBytes) return answer(413, { error: { code: "too-large" } });
        const bytes = Buffer.concat(chunks);
        const found = sniff(bytes);
        if (!found) return answer(415, { error: { code: "unsupported-type" } });
        const id = `${randomBytes(12).toString("hex")}.${found.ext}`;
        store.set(id, { bytes, type: found.type });
        stats.stored++;
        answer(201, { url: `${prefix}/uploads/${id}`, ...(found.width ? { width: found.width, height: found.height } : {}) });
      };
      if (delay) timer = setTimeout(respond, delay); else respond();
    });
  };

  const handle = async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (!url.pathname.startsWith(`${prefix}/uploads`)) return false;
    const path = url.pathname.slice(prefix.length);
    const origin = req.headers.origin;
    if (req.method === "OPTIONS") {
      res.writeHead(origin && ORIGIN.test(origin) ? 204 : 403, origin && ORIGIN.test(origin) ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, GET", "access-control-allow-headers": "content-type, x-file-name", "access-control-max-age": "60", vary: "origin" } : {}).end();
    } else if (req.method === "POST" && path === "/uploads") {
      post(req, res, url.searchParams);
    } else if (req.method === "GET" && /^\/uploads\/[0-9a-f]{24}\.(png|jpg|gif|webp)$/.test(path)) {
      const file = store.get(path.slice("/uploads/".length));
      if (!file) fail(req, res, 404, "not-found");
      else {
        res.writeHead(200, { "content-type": file.type, "content-length": file.bytes.length, "x-content-type-options": "nosniff", "cache-control": "no-store" });
        res.end(file.bytes);
      }
    } else fail(req, res, 404, "not-found");
    return true;
  };
  return { handle, store, stats };
}

/** Starts a server on 127.0.0.1 (port 0 picks a free one). Resolves to `{ url, close, store, stats }`. */
export async function startUploadServer(options = {}) {
  const handler = createUploadHandler(options);
  const server = createServer(async (req, res) => { if (!(await handler.handle(req, res))) { res.writeHead(404).end(); } });
  await new Promise((resolve) => server.listen(options.port ?? 0, options.host ?? "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, store: handler.store, stats: handler.stats, close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }) };
}
