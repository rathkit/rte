import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { exportHtml } from "../export.ts";
import type { FileLike } from "../plugin.ts";
import { images, type ImagesOptions } from "./plugin.ts";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
class FakeFile implements FileLike {
  readonly name: string;
  readonly type: string;
  readonly size: number;
  private readonly bytes: Uint8Array;
  constructor(name: string, type: string, size: number, head: readonly number[] = PNG, bytes?: Uint8Array) {
    this.name = name; this.type = type;
    this.bytes = bytes ?? new Uint8Array(size);
    if (!bytes) this.bytes.set(head);
    this.size = this.bytes.length;
  }
  slice(start = 0, end = this.size): FileLike { return new FakeFile(this.name, this.type, 0, [], this.bytes.slice(start, end)); }
  async arrayBuffer(): Promise<ArrayBuffer> { return this.bytes.slice().buffer as ArrayBuffer; }
  async text(): Promise<string> { return ""; }
}
type Control = { readonly signal: AbortSignal; readonly progress: (fraction: number) => void };
interface Call { readonly file: unknown; readonly info: { name: string; type: string; size: number }; readonly control: Control; resolve(url: string): void; reject(error: Error): void }

/** An editor whose uploads wait until the test settles them. */
const setup = (extra: ImagesOptions = {}) => {
  const calls: Call[] = [];
  const warnings: string[] = [];
  const rejected: string[] = [];
  // These tests use the old `uploadImage` on purpose, so its one-time `deprecated` notice is not what they look at.
  const engine = createEngine({ onWarning: (w) => { if (w.code !== "deprecated") warnings.push(w.code); } });
  engine.use(images({
    uploadImage: (file, info, control) => new Promise<string>((resolve, reject) => { calls.push({ file, info, control: control as Control, resolve, reject }); }),
    onImageRejected: (i) => rejected.push(i.reason),
    ...extra,
  }));
  const uploads = () => (engine.commands.state("image.upload").value as { uploads: readonly { id: number; name: string; progress: number; status: string; error?: string }[] }).uploads;
  return { engine, calls, warnings, rejected, uploads };
};
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const file = (name = "cat.png", size = 100): FileLike => new FakeFile(name, "image/png", size);

test("image.upload tracks the upload, reports progress and inserts the image when it is stored", async () => {
  const { engine, calls, uploads } = setup();
  assert.deepEqual(uploads(), []);
  assert.equal(engine.commands.run("image.upload", { file: file() }), true);
  await tick();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]?.info, { name: "cat.png", type: "image/png", size: 100 });
  assert.equal(uploads().length, 1);
  assert.equal(uploads()[0]?.status, "uploading");
  assert.equal(uploads()[0]?.progress, 0);
  calls[0]?.control.progress(0.5);
  assert.equal(uploads()[0]?.progress, 0.5);
  calls[0]?.control.progress(7);
  assert.equal(uploads()[0]?.progress, 1, "clamped");
  calls[0]?.control.progress(Number.NaN);
  assert.equal(uploads()[0]?.progress, 1, "nonsense is ignored");
  calls[0]?.resolve("https://example.test/cat.png");
  await tick();
  assert.deepEqual(uploads(), []);
  assert.equal(exportHtml(engine.document), '<p><img src="https://example.test/cat.png"></p>');
});

test("cancelling aborts the signal, and an answer that comes later inserts nothing", async () => {
  const { engine, calls, uploads } = setup();
  engine.commands.run("image.upload", { file: file() });
  await tick();
  const id = uploads()[0]?.id;
  assert.equal(calls[0]?.control.signal.aborted, false);
  assert.equal(engine.commands.run("image.upload.cancel", { id }), true);
  assert.equal(calls[0]?.control.signal.aborted, true);
  assert.deepEqual(uploads(), []);
  calls[0]?.resolve("https://example.test/late.png");
  await tick();
  assert.equal(exportHtml(engine.document), "<p></p>");
  assert.equal(engine.commands.run("image.upload.cancel", { id }), false, "already gone");
});

test("a failed upload stays in the list with its reason, and can be retried or dismissed", async () => {
  const { engine, calls, warnings, rejected, uploads } = setup();
  engine.commands.run("image.upload", { file: file() });
  await tick();
  calls[0]?.reject(new Error("503 from the server"));
  await tick();
  assert.equal(uploads()[0]?.status, "failed");
  assert.match(uploads()[0]?.error ?? "", /503 from the server/);
  assert.deepEqual(warnings, ["upload-failed"]);
  assert.deepEqual(rejected, ["upload-failed"]);
  const id = uploads()[0]?.id;
  assert.equal(engine.commands.run("image.upload.retry", { id }), true);
  await tick();
  assert.equal(calls.length, 2, "the same file is sent again");
  assert.equal(uploads()[0]?.status, "uploading");
  assert.equal(uploads()[0]?.progress, 0);
  calls[1]?.resolve("https://example.test/cat.png");
  await tick();
  assert.deepEqual(uploads(), []);
  assert.equal(exportHtml(engine.document), '<p><img src="https://example.test/cat.png"></p>');
  engine.commands.run("image.upload", { file: file("b.png") });
  await tick();
  calls[2]?.reject(new Error("no"));
  await tick();
  assert.equal(engine.commands.run("image.upload.cancel", { id: uploads()[0]?.id }), true, "dismissing a failed one");
  assert.deepEqual(uploads(), []);
  assert.equal(engine.commands.run("image.upload.retry", { id: 999 }), false);
});

test("a file that is not an image, is too big or lies about its type is refused and reported", async () => {
  const { engine, calls, rejected, uploads } = setup({ maxImageFileBytes: 1000 });
  assert.equal(engine.commands.run("image.upload", { file: new FakeFile("a.txt", "text/plain", 10) }), false);
  assert.equal(engine.commands.run("image.upload", { file: file("big.png", 5000) }), false);
  await tick();
  assert.equal(engine.commands.run("image.upload", { file: new FakeFile("fake.png", "image/png", 20, [1, 2, 3]) }), true);
  await tick();
  assert.deepEqual(calls, []);
  assert.deepEqual(uploads(), []);
  assert.deepEqual(rejected, ["too-large", "unsupported"]);
});

test("uploads started by dropping files can be seen and cancelled too", async () => {
  const { engine, calls, uploads } = setup();
  const pending = engine.fileHandlers[0]?.([file("drop.png")]);
  await tick();
  assert.equal(uploads().length, 1);
  engine.commands.run("image.upload.cancel", { id: uploads()[0]?.id });
  assert.equal(calls[0]?.control.signal.aborted, true);
  assert.equal(await pending, undefined, "nothing is inserted");
  await tick();
  assert.deepEqual(uploads(), []);
});

test("without uploadImage, image.upload embeds a small image", async () => {
  const engine = createEngine({ onWarning: () => undefined });
  engine.use(images());
  assert.equal(engine.commands.run("image.upload", { file: file("tiny.png", 40) }), true);
  await tick();
  assert.match(exportHtml(engine.document), /^<p><img src="data:image\/png;base64,/);
});
