// The editor's image upload driven against the reference server over a real loopback connection: the docs' own `uploadImage`, progress,
// cancelling (the request really is aborted) and a refusal from the server.
import { createEngine, exportHtml } from "@rathkit/rte-core";
import { images } from "@rathkit/rte-core/images";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { createRequestHandler, type ServerOptions } from "./server.ts";
import { memoryStorage, type UploadStorage } from "./storage.ts";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
const servers: Server[] = [];
async function start(options: ServerOptions): Promise<string> {
  const server = createServer(createRequestHandler(options));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
after(() => { for (const s of servers) { s.closeAllConnections(); s.close(); } });
const until = async (done: () => boolean): Promise<void> => { for (let i = 0; i < 400 && !done(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(done(), "timed out"); };

/** The `uploadImage` from docs/SERVER.md, with the signal passed on. */
const uploader = (base: string) => async (file: Blob, _info: unknown, control: { signal: AbortSignal; progress(n: number): void }): Promise<string> => {
  const res = await fetch(`${base}/uploads`, { method: "POST", body: file, headers: { "content-type": file.type }, signal: control.signal });
  const body = await res.json() as { url?: string; error?: { code: string } };
  if (!res.ok) throw new Error(body.error?.code ?? String(res.status));
  control.progress(1);
  return `${base}${body.url}`;
};
const editor = (base: string) => {
  const engine = createEngine({ onWarning: () => undefined });
  engine.use(images({ uploadImage: uploader(base) }));
  const uploads = () => (engine.commands.state("image.upload").value as { uploads: readonly { id: number; status: string; error?: string }[] }).uploads;
  return { engine, uploads };
};
const png = (): File => new File([PNG], "cat.png", { type: "image/png" });

test("a chosen file is stored by the reference server and the editor shows the address it was given", async () => {
  const base = await start({ storage: memoryStorage() });
  const { engine, uploads } = editor(base);
  assert.equal(engine.commands.run("image.upload", { file: png() }), true);
  await until(() => /<img/.test(exportHtml(engine.document)));
  const src = /<img src="([^"]+)">/.exec(exportHtml(engine.document))?.[1] ?? "";
  assert.ok(src.startsWith(`${base}/uploads/`) && /\/[0-9a-f]{32}\.png$/.test(src), `the address the server gave: ${src}`);
  assert.deepEqual(uploads(), []);
  assert.equal((await fetch(src)).status, 200, "and the address serves the image");
});

test("cancelling while the server is still storing the file inserts nothing, even when the server finishes", async () => {
  let started = false;
  const inner = memoryStorage();
  const slow: UploadStorage = {
    async put(key, file) { started = true; await new Promise((r) => setTimeout(r, 300)); return inner.put(key, file); },
    get: (key) => inner.get(key),
  };
  const base = await start({ storage: slow });
  const { engine, uploads } = editor(base);
  engine.commands.run("image.upload", { file: png() });
  await until(() => started && uploads().length === 1);
  assert.equal(engine.commands.run("image.upload.cancel", { id: uploads()[0]?.id }), true);
  assert.deepEqual(uploads(), []);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(exportHtml(engine.document), "<p></p>");
});

test("a refusal from the server is shown with its code and can be retried", async () => {
  const base = await start({ storage: memoryStorage(), maxUploadBytes: 4 });
  const { engine, uploads } = editor(base);
  engine.commands.run("image.upload", { file: png() });
  await until(() => uploads()[0]?.status === "failed");
  assert.equal(uploads()[0]?.error, "too-large");
  assert.equal(engine.commands.run("image.upload.retry", { id: uploads()[0]?.id }), true);
  await until(() => uploads()[0]?.status === "failed");
  assert.equal(exportHtml(engine.document), "<p></p>");
});
