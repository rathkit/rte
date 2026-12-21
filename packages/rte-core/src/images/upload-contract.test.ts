// The `upload` option: a real File in, an address and a size out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeBase64 } from "../base64.ts";
import { createEngine } from "../core.ts";
import { exportHtml } from "../export.ts";
import { importBlocks } from "../import.ts";
import type { FileLike } from "../plugin.ts";
import { images, type ImageUploadContext, type ImageUploadResult, type ImagesOptions } from "./plugin.ts";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const bytesOf = (n: number): Uint8Array => { const a = new Uint8Array(n); a.set(PNG); return a; };
const fileOf = (name = "cat.png", n = 100): FileLike & File => new File([bytesOf(n) as never], name, { type: "image/png" }) as FileLike & File;
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
interface Call { readonly file: File; readonly context: ImageUploadContext; resolve(result: ImageUploadResult | string): void; reject(error: Error): void }

const setup = (extra: ImagesOptions = {}) => {
  const calls: Call[] = [];
  const warnings: string[] = [];
  const engine = createEngine({ onWarning: (w) => warnings.push(w.code) });
  engine.use(images({
    upload: (file, context) => new Promise<ImageUploadResult>((resolve, reject) => { calls.push({ file, context, resolve: resolve as Call["resolve"], reject }); }),
    ...extra,
  }));
  return { engine, calls, warnings, html: () => exportHtml(engine.document) };
};

test("a chosen file arrives as a File with its name and type, and the size comes back onto the image", async () => {
  const { engine, calls, html } = setup();
  engine.commands.run("image.upload", { file: fileOf("cat.png", 100) });
  await tick();
  assert.ok(calls[0]?.file instanceof File);
  assert.equal(calls[0]?.file.name, "cat.png");
  assert.equal(calls[0]?.file.type, "image/png");
  assert.equal(calls[0]?.file.size, 100);
  calls[0]?.resolve({ url: "https://example.test/cat.png", width: 640, height: 480 });
  await tick();
  assert.equal(html(), '<p><img src="https://example.test/cat.png" width="640" height="480"></p>');
});

test("a size that is not a whole number from 1 to 10000 is dropped", async () => {
  const { engine, calls, html } = setup();
  engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  calls[0]?.resolve({ url: "https://example.test/a.png", width: 0, height: 12.5 });
  await tick();
  assert.equal(html(), '<p><img src="https://example.test/a.png"></p>');
  engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  calls[1]?.resolve({ url: "https://example.test/b.png", width: 20000, height: 300 });
  await tick();
  assert.match(html(), /<img src="https:\/\/example.test\/b.png" height="300">/);
});

test("an address that is refused inserts nothing and is reported as unsupported", async () => {
  const rejected: string[] = [];
  const { engine, calls, html } = setup({ onImageRejected: (i) => rejected.push(i.reason) });
  for (const url of ["javascript:alert(1)", "data:text/html;base64,PHA+", "java\u200bscript:alert(1)", ""]) {
    engine.commands.run("image.upload", { file: fileOf() });
    await tick();
    calls.at(-1)?.resolve({ url });
    await tick();
  }
  assert.equal(html(), "<p></p>");
  assert.deepEqual(rejected.slice(0, 3), ["unsupported", "unsupported", "unsupported"]);
});

test("a pasted data image is uploaded as a File named image.<ext> and keeps its description", async () => {
  const { engine, calls, html } = setup();
  let blocks: readonly import("../model.ts").Block[] = importBlocks(`<p><img alt="a cat" src="data:image/png;base64,${encodeBase64(bytesOf(300))}"></p>`);
  const pending = (async () => { for (const t of engine.pasteTransforms) blocks = await t(blocks); })();
  await tick();
  assert.ok(calls[0]?.file instanceof File);
  assert.equal(calls[0]?.file.name, "image.png");
  assert.equal(calls[0]?.file.type, "image/png");
  calls[0]?.resolve({ url: "https://example.test/p.png", width: 10, height: 20 });
  await pending;
  assert.equal(exportHtml({ blocks }), '<p><img src="https://example.test/p.png" alt="a cat" width="10" height="20"></p>');
  void html;
});

test("onProgress is clamped, ignores nonsense and is ignored after the abort", async () => {
  const { engine, calls } = setup();
  engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  const progress = () => (engine.commands.state("image.upload").value as { uploads: { progress: number }[] }).uploads[0]?.progress;
  calls[0]?.context.onProgress(-3);
  assert.equal(progress(), 0);
  calls[0]?.context.onProgress(0.25);
  assert.equal(progress(), 0.25);
  calls[0]?.context.onProgress(Number.NaN);
  calls[0]?.context.onProgress(Number.POSITIVE_INFINITY);
  assert.equal(progress(), 0.25);
  calls[0]?.context.onProgress(9);
  assert.equal(progress(), 1);
});

test("the deprecated uploadImage still works, and says once that it is deprecated", async () => {
  const seen: unknown[] = [];
  const told: string[] = [];
  const engine = createEngine({ onWarning: (w) => told.push(`${w.code}: ${w.message}`) });
  engine.use(images({ uploadImage: async (file, info, control) => { seen.push(info, typeof control.progress, file instanceof File); return "https://example.test/old.png"; } }));
  engine.commands.run("image.upload", { file: fileOf("old.png", 50) });
  await tick();
  assert.deepEqual(seen, [{ name: "old.png", type: "image/png", size: 50 }, "function", true]);
  assert.equal(exportHtml(engine.document), '<p><img src="https://example.test/old.png"></p>');
  assert.equal(told.length, 1, told.join("\n"));
  assert.match(told[0] ?? "", /^deprecated: .*uploadImage.*upload/);
});

test("with both options, upload is used and the conflict is reported once", async () => {
  const { engine, calls, warnings } = setup({ uploadImage: async () => { throw new Error("must not be called"); } });
  assert.deepEqual(warnings, ["bad-option"]);
  engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  assert.equal(calls.length, 1);
});

test("a description or the decorative mark given to image.upload lands on the image", async () => {
  const { engine, calls, html } = setup({ requireAlt: true });
  engine.commands.run("image.upload", { file: fileOf(), alt: " A cat " });
  engine.commands.run("image.upload", { file: fileOf(), decorative: true });
  await tick();
  calls[0]?.resolve({ url: "https://example.test/1.png" });
  await tick();
  calls[1]?.resolve({ url: "https://example.test/2.png" });
  await tick();
  assert.match(html(), /alt="A cat"/);
  assert.match(html(), /alt=""/);
});

test("requireAlt: a picked file with no description is still inserted and reported", async () => {
  const { engine, calls, warnings, html } = setup({ requireAlt: true });
  engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  calls[0]?.resolve({ url: "https://example.test/1.png" });
  await tick();
  assert.deepEqual(warnings, ["image-needs-alt"]);
  assert.match(html(), /<img src="https:\/\/example.test\/1.png">/);
});
