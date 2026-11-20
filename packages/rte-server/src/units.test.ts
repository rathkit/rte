import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { isPublicAddress } from "./addresses.ts";
import { createRateLimiter } from "./ratelimit.ts";
import { sniffImageType } from "./sniff.ts";
import { fileStorage, isUploadKey, memoryStorage, newUploadKey, uploadKeyType } from "./storage.ts";
import { cleanHtml } from "./clean/index.ts";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

test("isPublicAddress refuses every private, loopback, link-local and reserved form", () => {
  const refused = [
    "127.0.0.1", "127.255.255.254", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "0.1.2.3", "192.0.2.1", "198.18.0.1", "198.51.100.1", "203.0.113.1", "224.0.0.1", "239.1.1.1", "240.0.0.1",
    "255.255.255.255", "::", "::1", "[::1]", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "::127.0.0.1",
    "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1", "2001::1", "fc00::1", "fd12:3456::1", "fe80::1", "fe80::1%eth0", "fec0::1",
    "ff02::1", "100::1", "3fff::1", "localhost", "example.com", "", "1.2.3", "not an address",
  ];
  for (const a of refused) assert.equal(isPublicAddress(a), false, a);
  for (const a of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1", "100.128.0.1", "2606:4700:4700::1111", "[2a00:1450::1]"]) {
    assert.equal(isPublicAddress(a), true, a);
  }
});

test("sniffImageType reads the bytes, not the claim", () => {
  assert.equal(sniffImageType(PNG), "image/png");
  assert.equal(sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(sniffImageType(new TextEncoder().encode("GIF89a......")), "image/gif");
  assert.equal(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WAVEfmt ")), undefined, "a RIFF that is not WebP");
  assert.equal(sniffImageType(new TextEncoder().encode("BM" + "\0".repeat(30))), "image/bmp");
  assert.equal(sniffImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")), undefined);
  assert.equal(sniffImageType(new TextEncoder().encode("<html><script>alert(1)</script>")), undefined);
  assert.equal(sniffImageType(new Uint8Array()), undefined);
  assert.equal(sniffImageType(PNG.slice(0, 5)), undefined, "a cut-off signature");
});

test("upload keys are random, typed by their extension, and nothing else is a key", () => {
  const key = newUploadKey("image/png") as string;
  assert.match(key, /^[0-9a-f]{32}\.png$/);
  assert.notEqual(newUploadKey("image/png"), key);
  assert.equal(newUploadKey("text/html"), undefined);
  assert.equal(uploadKeyType(key), "image/png");
  assert.equal(uploadKeyType(newUploadKey("image/svg+xml") as string), "image/svg+xml");
  const hex = "0123456789abcdef0123456789abcdef";
  for (const bad of ["../etc/passwd", `../${hex}.png`, `${hex}.png/..`, `${hex}.PNG`, `${hex}.html`, `${hex}.png\0`, `${hex}.png.exe`,
    `..%2f${hex}.png`, `sub/${hex}.png`, `sub\\${hex}.png`, `${hex.toUpperCase()}.png`, "", ".png", `${hex}`]) {
    assert.equal(isUploadKey(bad), false, JSON.stringify(bad));
  }
});

test("fileStorage writes inside its folder only, never replaces, and refuses keys it did not make", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rte-server-"));
  try {
    const folder = join(dir, "uploads");
    const storage = fileStorage(folder);
    writeFileSync(join(dir, "secret.txt"), "secret");
    const key = newUploadKey("image/png") as string;
    await storage.put(key, { bytes: PNG, type: "image/png" });
    assert.deepEqual(readdirSync(folder), [key]);
    assert.deepEqual(new Uint8Array((await storage.get(key))?.bytes ?? []), PNG);
    assert.equal((await storage.get(key))?.type, "image/png");
    await assert.rejects(storage.put(key, { bytes: PNG, type: "image/png" }), /EEXIST/);
    await assert.rejects(storage.put(newUploadKey("image/gif") as string, { bytes: PNG, type: "image/png" }), /does not match/);
    for (const bad of ["../secret.txt", "..%2fsecret.txt", "/etc/passwd", "..\\secret.txt", "secret.txt\0.png"]) {
      await assert.rejects(storage.put(bad, { bytes: PNG, type: "image/png" }), /Not an upload key/, bad);
      assert.equal(await storage.get(bad), undefined, bad);
    }
    assert.equal(await storage.get(newUploadKey("image/png") as string), undefined, "a key with no file");
    assert.deepEqual(readdirSync(dir).sort(), ["secret.txt", "uploads"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("memoryStorage keeps a copy and refuses keys it did not make", async () => {
  const storage = memoryStorage();
  const key = newUploadKey("image/png") as string;
  const bytes = new Uint8Array(PNG);
  await storage.put(key, { bytes, type: "image/png" });
  bytes[0] = 0;
  assert.equal((await storage.get(key))?.bytes[0], 0x89);
  await assert.rejects(storage.put(key, { bytes, type: "image/png" }));
  await assert.rejects(storage.put("../x.png", { bytes, type: "image/png" }));
  assert.equal(await storage.get("../x.png"), undefined);
});

test("createRateLimiter allows the limit per key and window, then starts again", () => {
  let now = 0;
  const limit = createRateLimiter({ limit: 2, windowMs: 1000, now: () => now });
  const a = { headers: {}, socket: { remoteAddress: "1.1.1.1" }, async *[Symbol.asyncIterator]() {} };
  const b = { headers: {}, socket: { remoteAddress: "2.2.2.2" }, async *[Symbol.asyncIterator]() {} };
  assert.deepEqual([limit(a, "upload"), limit(a, "upload"), limit(a, "upload")], [true, true, false]);
  assert.equal(limit(a, "link-check"), true, "counted per action");
  assert.equal(limit(b, "upload"), true, "counted per address");
  now = 1000;
  assert.equal(limit(a, "upload"), true, "a new window");
});

test("cleanHtml keeps what the editor keeps and drops what it drops", () => {
  assert.equal(cleanHtml('<p onclick="x()">Hi<script>x()</script></p>'), "<p>Hi</p>");
  const dirty = '<p><a href="javascript:alert(1)">a</a> <a href="https://example.com/">b</a> <img src="x" onerror="alert(1)"></p><iframe src="https://x"></iframe><style>p{}</style>';
  const clean = cleanHtml(dirty);
  assert.doesNotMatch(clean, /javascript:|onerror|iframe|style|script/i);
  assert.match(clean, /<a href="https:\/\/example.com\/">b<\/a>/);
  assert.match(cleanHtml("<ul><li>one</li><li>two</li></ul>"), /<ul><li>(<p>)?one/);
  assert.match(cleanHtml("<table><tbody><tr><td>a</td><td>b</td></tr></tbody></table>"), /<table>[\s\S]*<td>(<p>)?a/);
  // Cleaning twice changes nothing more.
  assert.equal(cleanHtml(clean), clean);
});

test("cleanHtml cleans SVG images with the SVG cleaner, and drops them when told to", () => {
  const svg = (text: string): string => `<p><img src="data:image/svg+xml;base64,${Buffer.from(text).toString("base64")}"></p>`;
  const bad = svg('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><rect width="1" height="1"/></svg>');
  const kept = cleanHtml(bad);
  const src = /src="data:image\/svg\+xml;base64,([^"]+)"/.exec(kept)?.[1];
  assert.ok(src, kept);
  const text = Buffer.from(src, "base64").toString();
  assert.doesNotMatch(text, /onload|script/);
  assert.match(text, /<rect/);
  assert.doesNotMatch(cleanHtml(bad, { svg: false }), /<img/);
});

test("cleanHtml follows the content profile and reports what it could not use", () => {
  const png = `<p><img src="data:image/png;base64,${Buffer.from(PNG).toString("base64")}"></p>`;
  assert.match(cleanHtml(png), /data:image\/png/);
  assert.doesNotMatch(cleanHtml(png, { content: { profile: "strict" } }), /data:image/, "strict refuses data images");
  assert.doesNotMatch(cleanHtml('<p><a href="tel:1">t</a></p>', { content: { profile: "strict" } }), /tel:/);
  const warnings: string[] = [];
  assert.equal(cleanHtml("<p>" + "a".repeat(50) + "</p>", { content: { maxInputLength: 10 }, onWarning: (m) => warnings.push(m) }), "<p></p>");
  assert.match(warnings.join(), /limit is 10/);
  cleanHtml("<p>a</p>", { content: { profile: "nope" as never }, onWarning: (m) => warnings.push(m) });
  assert.match(warnings.join(), /not a profile/);
});
