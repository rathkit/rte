import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { combinations, loadExamples } from "./examples.mjs";

const examples = await loadExamples();

/** What each file an example shows beside its snippet has to do when it is run. */
const fileChecks = {
  async "upload/server.js"(code) {
    const work = mkdtempSync(join(tmpdir(), "rte-example-"));
    let server;
    try {
      mkdirSync(join(work, "node_modules/@rathkit"), { recursive: true });
      for (const name of ["rte-core", "rte-server"]) symlinkSync(fileURLToPath(new URL(`../packages/${name}`, import.meta.url)), join(work, "node_modules/@rathkit", name));
      writeFileSync(join(work, "server.mjs"), code);
      const port = await new Promise((done) => { const probe = createServer().listen(0, "127.0.0.1", () => { const { port: free } = probe.address(); probe.close(() => done(free)); }); });
      server = spawn(process.execPath, ["server.mjs"], { cwd: work, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
      const png = new Uint8Array(33);
      png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 30, 0, 0, 0, 20]);
      // The request the snippet makes.
      const send = () => fetch(`http://127.0.0.1:${port}/rte/uploads`, { method: "POST", body: new File([png], "dot.png", { type: "image/png" }) });
      let response;
      for (let i = 0; i < 100 && !response; i++) response = await send().catch(() => new Promise((done) => setTimeout(done, 50)));
      assert.equal(response?.status, 201);
      const { url } = await response.json();
      assert.match(url, /^\/rte\/uploads\//);
      assert.equal((await fetch(`http://127.0.0.1:${port}${url}`)).status, 200, "the address serves the picture");
    } finally {
      if (server) { const gone = once(server, "exit"); server.kill(); await gone; }
      rmSync(work, { recursive: true, force: true });
    }
  },
};

test("a marker for a live example in the docs names one that is here", () => {
  const docs = new URL("../docs/", import.meta.url);
  const ids = new Set(examples.map((e) => e.id));
  const markers = readdirSync(docs, { recursive: true }).filter((f) => f.endsWith(".md")).flatMap((f) => [...readFileSync(new URL(f, docs), "utf8").matchAll(/^<!-- live: (.*?) -->$/gm)].map((m) => [f, m[1]]));
  assert.ok(markers.length > 0);
  for (const [file, name] of markers) assert.ok(name.startsWith("rte/") && ids.has(name.slice(4)), `${file}: there is no example ${name}`);
});

test("there are examples", () => assert.ok(examples.length > 0));

for (const { id, file, module: example } of examples) {
  test(`${id}: has the shape the site reads`, () => {
    assert.equal(example.id, id, "the id is the file's name");
    for (const name of ["title", "html", "markup"]) assert.ok(typeof example[name] === "string" && example[name], name);
    assert.ok(example.styles.every((s) => /^@rathkit\/[a-z-]+\/[a-z-]+\.css$/.test(s)), "the styles are our packages' files");
    assert.equal(typeof example.mount, "function");
    assert.ok(example.options.length >= 1 && example.options.length <= 3, "one to three options");
    for (const option of example.options) {
      assert.ok(option.name && option.label, "an option has a name and a label");
      assert.ok(option.values.length >= 2 && option.values.every((v) => v.label && v.value !== undefined), `${option.name} has labeled values`);
    }
  });

  test(`${id}: its note and files are what the site can show`, () => {
    if (example.note !== undefined) assert.match(example.note, /^[A-Z][^\n]{10,90}\.$/, "one sentence");
    const names = (example.files ?? []).map((f) => f.name);
    assert.equal(new Set([...names, "main.js", "index.html"]).size, names.length + 2, "the names are unique");
    for (const f of example.files ?? []) {
      assert.ok(["js", "ts", "css", "html", "json", "sh"].includes(f.lang) && f.code.trim(), f.name);
      assert.ok(fileChecks[`${id}/${f.name}`], `${f.name} needs a test that runs it: add one to fileChecks`);
    }
  });

  for (const f of example.files ?? []) test(`${id}: ${f.name} runs`, () => fileChecks[`${id}/${f.name}`]?.(f.code));

  test(`${id}: imports nothing until it is mounted`, () => {
    // The files it shows are text in it, with imports of their own.
    const own = (example.files ?? []).reduce((text, f) => text.replace(f.code.replaceAll("`", "\\`"), ""), readFileSync(file, "utf8"));
    assert.ok(!/^import\s/m.test(own), "there is an import at the top of the file");
  });

  test(`${id}: each choice changes the snippet, and the defaults are what no choice gives`, () => {
    // An option marked `demo` says how the demo behaves, which the code does not show.
    for (const option of example.options.filter((o) => o.demo)) assert.equal(new Set(option.values.map((v) => example.snippet({ [option.name]: v.value }))).size, 1, `${option.name} is not in the code`);
    const all = combinations(example.options.filter((o) => !o.demo));
    assert.equal(new Set(all.map((values) => example.snippet(values))).size, all.length);
    assert.equal(example.snippet(all[0]), example.snippet());
    const imported = new Set(all.flatMap((values) => [...example.snippet(values).matchAll(/^import "([^"]+\.css)";$/gm)].map((m) => m[1])));
    assert.deepEqual([...imported].sort(), example.styles.toSorted(), "the styles are those the versions of the snippet import");
    for (const values of all) assert.ok(example.snippet(values).trimEnd().split("\n").length <= 21, "the snippet fits on a screen with the editor");
  });
}
