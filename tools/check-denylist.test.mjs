// The word check and its one exception: packages/compat-* may name the approved products, and everywhere else only the package name
// compat-<name> may (CONTRIBUTING.md, "Naming other products"). The words here are made up.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const script = join(import.meta.dirname, "check-denylist.mjs");

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, stdio: "pipe" });

const write = (dir, path, text) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
};

/** A repository with these files; with `history`, they are committed under that message. */
function repo(t, files, history) {
  const dir = mkdtempSync(join(tmpdir(), "rte-words-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(dir, "init", "-q");
  for (const [path, text] of Object.entries(files)) write(dir, path, text);
  if (history) {
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "--allow-empty", "-m", history);
  }
  return dir;
}

function check(dir, { approved = "acme", history = false } = {}) {
  const env = { PATH: process.env.PATH, RATHKIT_DENYLIST: "acme,globex", RATHKIT_DENYLIST_COMPAT_ALLOW: approved };
  const result = spawnSync(process.execPath, [script, ...(history ? ["--history"] : [])], { cwd: dir, env, encoding: "utf8" });
  return { status: result.status, output: result.stdout + result.stderr };
}

const passes = (result) => assert.equal(result.status, 0, result.output);
const fails = (result, where) => {
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, where);
};

test("an approved name passes anywhere inside a compat package", (t) => {
  passes(check(repo(t, { "packages/compat-acme/src/acme.ts": "// Options from Acme\n" })));
});

test("a name that is not approved fails inside a compat package", (t) => {
  fails(check(repo(t, { "packages/compat-acme/README.md": "Like Globex\n" })), /packages\/compat-acme\/README\.md:1/);
});

test("the package name passes outside the compat folders, in text and in paths", (t) => {
  const dir = repo(t, {
    "pnpm-lock.yaml": "  packages/compat-acme:\n",
    "README.md": "| [`@rathkit/compat-acme`](packages/compat-acme) | Compat-Acme-tables |\n",
    "docs/compat-acme.md": "See the package.\n",
  });
  passes(check(dir));
});

test("the bare name fails outside the compat folders, also beside the package name", (t) => {
  fails(check(repo(t, { "README.md": "compat-acme works with Acme\n" })), /README\.md:1/);
  fails(check(repo(t, { "docs/acme.md": "text\n" })), /docs\/acme\.md \(path\)/);
});

test("a package name holding a name that is not approved fails", (t) => {
  fails(check(repo(t, { "README.md": "compat-globex\n" })), /README\.md:1/);
  fails(check(repo(t, { "README.md": "compat-acme-globex\n" })), /README\.md:1/);
});

test("only a whole compat- token is a package name", (t) => {
  fails(check(repo(t, { "README.md": "incompat-acme\n" })), /README\.md:1/);
  fails(check(repo(t, { "README.md": "compat-acme_or_globex\n" })), /README\.md:1/);
});

test("with nothing approved, nothing passes", (t) => {
  fails(check(repo(t, { "README.md": "compat-acme\n" }), { approved: "" }), /README\.md:1/);
  fails(check(repo(t, { "packages/compat-acme/README.md": "x\n" }), { approved: "" }), /\(path\)/);
});

test("history: compat package files, their paths and the package name in a message pass", (t) => {
  const dir = repo(t, { "packages/compat-acme/src/acme.ts": "// Acme\n", "pnpm-lock.yaml": "  packages/compat-acme:\n" }, "feat: add compat-acme");
  passes(check(dir, { history: true }));
});

test("history: the bare name fails in a message, in a path and in a line since removed", (t) => {
  fails(check(repo(t, {}, "feat: options from Acme"), { history: true }), /message or author/);
  fails(check(repo(t, { "docs/acme.md": "text\n" }, "docs: add"), { history: true }), /docs\/acme\.md \(path\)/);
  const dir = repo(t, { "README.md": "Acme\n" }, "docs: add");
  write(dir, "README.md", "gone\n");
  git(dir, "commit", "-q", "-a", "-m", "docs: remove");
  passes(check(dir));
  fails(check(dir, { history: true }), /:README\.md/);
});

test("history: a name that is not approved fails in a compat package and in a package name", (t) => {
  fails(check(repo(t, { "packages/compat-acme/a.md": "Globex\n" }, "docs: add"), { history: true }), /packages\/compat-acme\/a\.md/);
  fails(check(repo(t, {}, "feat: add compat-globex"), { history: true }), /message or author/);
});
