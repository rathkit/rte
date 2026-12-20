import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../..");
const dir = join(root, "starters");
const names = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const read = (...p) => readFileSync(join(dir, ...p), "utf8");

test("the starters are the stacks the roadmap names: ten frameworks and a server-rendered form", () => {
  assert.deepEqual(names, ["angular", "astro", "jquery", "next", "nuxt", "react", "server-form", "svelte", "sveltekit", "vanilla", "vue"]);
});

test("each starter is a project of its own: README, lockfile, the supply-chain rules, exact versions, the editor at next", () => {
  for (const name of names) {
    for (const file of ["README.md", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]) assert.ok(existsSync(join(dir, name, file)), `${name}/${file}`);
    const pkg = JSON.parse(read(name, "package.json"));
    assert.equal(pkg.private, true, name);
    for (const script of ["build", "start"]) assert.equal(typeof pkg.scripts?.[script], "string", `${name} has a ${script} script`);
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [dep, spec] of Object.entries(deps)) {
      if (dep.startsWith("@rathkit/")) assert.equal(spec, "next", `${name}: ${dep} follows the next tag`);
      else assert.match(spec, /^\d+\.\d+\.\d+$/, `${name}: ${dep} is pinned exactly (${spec})`);
    }
    assert.ok(Object.keys(deps).some((d) => d.startsWith("@rathkit/")), `${name} uses the editor`);
    const workspace = read(name, "pnpm-workspace.yaml");
    assert.match(workspace, /^minimumReleaseAge: 4320$/m, name);
    assert.match(workspace, /^strictDepBuilds: true$/m, name);
    assert.match(workspace, /^minimumReleaseAgeExclude:\n\s+- "@rathkit\/\*"$/m, name);
    // The lockfile is the one for this package.json: every dependency is in it with the same specifier.
    const lock = read(name, "pnpm-lock.yaml");
    for (const [dep, spec] of Object.entries(deps)) assert.match(lock, new RegExp(`^\\s+'?${dep.replace(/[.*+?^${}()|[\]\\/@-]/g, "\\$&")}'?:\\n\\s+specifier: ${spec}$`, "m"), `${name}: ${dep} ${spec} is in the lockfile`);
    assert.match(read(name, "README.md"), /pnpm install/, name);
  }
});

test("the index lists every starter, and CI runs every one", () => {
  const index = read("README.md");
  const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
  const matrix = /starter: \[([^\]]+)\]/.exec(ci)?.[1].split(",").map((s) => s.trim()).sort();
  assert.deepEqual(matrix, names, "the starters job matrix");
  for (const name of names) assert.match(index, new RegExp(`\\[\`${name}\`\\]\\(${name}\\)`), name);
});

test("a starter's page shows its own output, which the smoke check reads", () => {
  for (const name of names) {
    const files = [];
    const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.name === "node_modules") continue; if (e.isDirectory()) walk(join(d, e.name)); else if (/\.(html|jsx|vue|svelte|astro|ts|js|mjs)$/.test(e.name)) files.push(readFileSync(join(d, e.name), "utf8")); } };
    walk(join(dir, name));
    assert.ok(files.some((f) => /<output id="html"/.test(f)), `${name} has <output id="html">`);
    assert.ok(files.some((f) => /Start here/.test(f)), `${name} starts with "Start here"`);
  }
});
