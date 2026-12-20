// The rte-migrate command over a copy of the corpus: it reports by default, writes only when asked, and never writes a file it could not read.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { runMigrate } from "./cli.ts";

const corpus = new URL("./corpus/", import.meta.url).pathname;
let base: string;
before(() => { base = mkdtempSync(join(tmpdir(), "rte-migrate-")); });
after(() => rmSync(base, { recursive: true, force: true }));

/** A fresh copy of the corpus, so a test that writes cannot change what the next reads. */
function fresh(name: string): string {
  const dir = join(base, name);
  cpSync(corpus, join(dir, "pages"), { recursive: true });
  return dir;
}
function run(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
  let out = "";
  let err = "";
  const code = runMigrate(args, { cwd, out: (t) => { out += t; }, err: (t) => { err += t; } });
  return { code, out, err };
}
const snapshot = (dir: string): Record<string, string> => Object.fromEntries(readdirSync(dir).map((n) => [n, readFileSync(join(dir, n), "utf8")]));

test("by default it reports and writes nothing", () => {
  const cwd = fresh("dry");
  const before = snapshot(join(cwd, "pages"));
  const { code, out } = run(cwd, "pages");
  assert.equal(code, 0);
  assert.match(out, /unchanged\s+pages\/clean-fragment\.html/);
  assert.match(out, /lossy\s+pages\/hostile\.html/);
  assert.match(out, /elements gone: .*font x1/);
  assert.match(out, /text lost: \d+ words? \(Fallback/);
  assert.match(out, /Nothing was written\. Add --write/);
  assert.deepEqual(snapshot(join(cwd, "pages")), before);
});

test("--write rewrites each changed file with the cleaned HTML and leaves unchanged files alone", () => {
  const cwd = fresh("write");
  const { code, out } = run(cwd, "pages", "--write");
  assert.equal(code, 0);
  assert.doesNotMatch(out, /Nothing was written/);
  const files = snapshot(join(cwd, "pages"));
  assert.doesNotMatch(files["hostile.html"] ?? "", /<script|onclick|javascript:/);
  assert.match(files["legacy-markup.html"] ?? "", /<strong>finance<\/strong>/);
  assert.equal(files["clean-fragment.html"], readFileSync(join(corpus, "clean-fragment.html"), "utf8"), "an unchanged file is not touched");
  assert.deepEqual(run(cwd, "pages", "--check").code, 0, "after writing, there is nothing left to change");
  assert.equal(readdirSync(join(cwd, "pages")).some((n) => n.includes(".tmp")), false);
});

test("--backup keeps the original beside the written file", () => {
  const cwd = fresh("backup");
  run(cwd, "pages", "--write", "--backup");
  assert.equal(readFileSync(join(cwd, "pages", "hostile.html.orig"), "utf8"), readFileSync(join(corpus, "hostile.html"), "utf8"));
  assert.equal(existsSync(join(cwd, "pages", "clean-fragment.html.orig")), false);
});

test("--out writes copies into another folder and leaves the originals", () => {
  const cwd = fresh("out");
  const before = snapshot(join(cwd, "pages"));
  mkdirSync(join(cwd, "pages", "sub"));
  writeFileSync(join(cwd, "pages", "sub", "nested.htm"), '<p align="center"><font color="red">Nested</font></p>');
  const { code } = run(cwd, "pages", "--out", "clean");
  assert.equal(code, 0);
  assert.equal(readFileSync(join(cwd, "clean", "sub", "nested.htm"), "utf8"), '<p style="text-align: center;"><span style="color: red;">Nested</span></p>');
  assert.match(readFileSync(join(cwd, "clean", "legacy-markup.html"), "utf8"), /<strong>/);
  for (const [name, text] of Object.entries(before)) assert.equal(readFileSync(join(cwd, "pages", name), "utf8"), text);
});

test("--check fails when a file would change, and only then", () => {
  const cwd = fresh("check");
  assert.equal(run(cwd, "pages", "--check").code, 1);
  assert.equal(run(cwd, join("pages", "clean-fragment.html"), "--check").code, 0);
});

test("a profile is chosen with --profile, and --compare shows all three", () => {
  const cwd = fresh("profiles");
  assert.match(run(cwd, "pages/images-and-links.html", "--profile", "loose").out, /unchanged|changed/);
  assert.match(run(cwd, "pages/images-and-links.html", "--profile", "loose").out, /1 files?: 0 unchanged, 1 would change \(text and images kept\)/);
  assert.match(run(cwd, "pages/images-and-links.html", "--profile", "strict").out, /links gone: .*tel x1/);
  const compared = run(cwd, "pages/images-and-links.html", "--compare");
  assert.match(compared.out, /strict .*addresses gone/);
  assert.match(compared.out, /loose\s+nothing gone/);
  assert.equal(run(cwd, "pages", "--compare", "--write").code, 2);
});

test("a file the editor cannot read as a whole is reported and never written", () => {
  const cwd = fresh("long");
  const long = `<p>${"word ".repeat(250_000)}</p>`;
  writeFileSync(join(cwd, "pages", "long.html"), long);
  const { code, out } = run(cwd, "pages/long.html", "--profile", "strict", "--write");
  assert.equal(code, 1);
  assert.match(out, /unreadable\s+pages\/long\.html/);
  assert.equal(readFileSync(join(cwd, "pages", "long.html"), "utf8"), long);
  assert.equal(run(cwd, "pages/long.html", "--profile", "standard", "--write").code, 0);
});

test("--list reads paths from a file, --ext chooses extensions, --json prints a report", () => {
  const cwd = fresh("list");
  writeFileSync(join(cwd, "pages", "note.txt"), "<p><font>Text</font></p>");
  writeFileSync(join(cwd, "paths.txt"), "pages/note.txt\n\npages/hostile.html\n");
  const listed = run(cwd, "--list", "paths.txt", "--json");
  const json = JSON.parse(listed.out) as { files: { path: string; status: string; report: { output?: string; elements: Record<string, number> } }[] };
  assert.deepEqual(json.files.map((f) => f.path), ["pages/note.txt", "pages/hostile.html"]);
  assert.equal(json.files[0]?.report.elements.font, 1);
  assert.equal(json.files[0]?.report.output, undefined, "the JSON report does not repeat every page");
  assert.match(run(cwd, "pages", "--ext", "txt").out, /1 file: 0 unchanged, 1 would change/);
  assert.match(run(cwd, "pages").out, /\n5 files/);
});

test("usage errors and missing files", () => {
  const cwd = fresh("errors");
  assert.equal(run(cwd).code, 2);
  assert.equal(run(cwd, "--profile", "wide", "pages").code, 2);
  assert.equal(run(cwd, "--nonsense").code, 2);
  const missing = run(cwd, "nothing-here");
  assert.equal(missing.code, 1);
  assert.match(missing.out, /error\s+nothing-here/);
  assert.match(run(cwd, "--help").out, /Usage: rte-migrate/);
});
