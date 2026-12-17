// Holds the built packages to what makes them tree-shakable. Run after the build:  pnpm check:treeshake
//
// Layer A needs only Node.
//  - every package that exports code says `sideEffects`, and every file it lists exists;
//  - every export of @rathkit/rte-core has a size budget, or a stated exemption in tools/treeshake-probes.json;
//  - importing each built export file, in a Node with no page, throws nothing, reads none of the page's globals (window, document,
//    timers, storage, ...), adds no global and changes no built-in prototype. Files a package lists in `sideEffects`, and wrappers
//    whose framework is not installed, are skipped.
// Layer B needs the minifier (RTE_PACK, the rkp tools/pack.ref pins; required when CI is set).
//  - bundling `import "./dist/<entry>.js"` of each export, from a copy of the package with `sideEffects` taken out, must leave nothing
//    (without that, the probe would prove only the flag);
//  - each probe in tools/treeshake-probes.json bundles a few names from an entry and says which built files must not be in the result.
// A probe with "splitting" reads only what loads with the entry, leaving out the parts it loads on first use with import().
// A probe that is known to fail carries "expectFail" with the reason; it fails the check once it passes, so the note is not left behind.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bareImports, bundle, bundleSplit, lazyFiles } from "./bundle.mjs";
import { packVersionProblem, parsePackRef } from "./size-baseline.mjs";

/** The built file each export of a package.json points at, by subpath. Only the code: a style sheet or a types-only export is left out. */
export function exportFiles(meta) {
  const out = {};
  for (const [subpath, target] of Object.entries(meta.exports ?? {})) {
    const file = typeof target === "string" ? target : (target.default ?? target.import);
    if (typeof file === "string" && /\.m?js$/.test(file)) out[subpath] = file.replace(/^\.\//, "");
  }
  return out;
}

// A pattern with no slash matches the file name wherever the file is, as bundlers read `sideEffects`.
const globToRegExp = (glob) => new RegExp(`^${glob.includes("/") ? "" : "(?:.*/)?"}${glob.replace(/^\.\//, "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\0").replace(/\*/g, "[^/]*").replace(/\0/g, ".*")}$`);

/** What is wrong with the `sideEffects` of one package.json. `files` lists the package's files, relative to its folder. */
export function sideEffectsProblems(meta, files) {
  const name = meta.name;
  if (Object.keys(exportFiles(meta)).length === 0) return [];
  if (meta.sideEffects === undefined) return [`${name} exports code but its package.json has no "sideEffects": say false, or list the files that do something when they load`];
  if (meta.sideEffects === true || meta.sideEffects === false) return [];
  if (!Array.isArray(meta.sideEffects)) return [`${name}: "sideEffects" must be false or a list of files`];
  const out = [];
  for (const entry of meta.sideEffects) {
    const pattern = globToRegExp(entry);
    if (!files.some((f) => pattern.test(f))) out.push(`${name}: "sideEffects" lists ${entry}, which is not in the package`);
  }
  return out;
}

/** Files a package lists as having side effects (the ones the purity checks skip), relative to its folder. */
export function sideEffectFiles(meta, files) {
  if (!Array.isArray(meta.sideEffects)) return new Set();
  const patterns = meta.sideEffects.map(globToRegExp);
  return new Set(files.filter((f) => patterns.some((p) => p.test(f))));
}

/** Exports of a package that no budget measures and no exemption explains, and exemptions that no longer apply. `exempt` maps "subpath" to the reason. */
export function budgetProblems(meta, exempt = {}) {
  const budgeted = new Set((meta.rathkit?.budgets ?? []).map((b) => b.entry.replace(/^\.\//, "")));
  const exports = exportFiles(meta);
  const out = [];
  for (const [subpath, file] of Object.entries(exports)) {
    if (!budgeted.has(file) && !(subpath in exempt)) out.push(`${meta.name} ${subpath} (${file}) has no size budget and no exemption in tools/treeshake-probes.json`);
  }
  for (const subpath of Object.keys(exempt)) {
    if (!(subpath in exports)) out.push(`${meta.name}: the exemption for ${subpath} names no export`);
    else if (budgeted.has(exports[subpath])) out.push(`${meta.name}: ${subpath} has a size budget now, so its exemption can go`);
  }
  return out;
}

/** What importing a file did, as the probe script reports it, in sentences. Empty when it did nothing. */
export function purityProblems(file, result, allowedReads = {}) {
  const out = [];
  if (result.threw) out.push(`${file} throws when it is imported: ${result.threw}`);
  for (const name of result.touched ?? []) if (!(name in allowedReads)) out.push(`${file} reads ${name} when it is imported`);
  for (const name of result.added ?? []) out.push(`${file} adds the global ${name} when it is imported`);
  for (const name of result.changed ?? []) out.push(`${file} changes ${name} when it is imported`);
  return out;
}

// The metafile of rathkit-pack lists every module the entry reaches, whether or not its code survives tree-shaking (its bytesInOutput
// is an estimate spread over them), so what a bundle carries is read from its own code instead: the bundle is made without minifying,
// and a built file counts as carried when a name it declares at the top level is declared at the top level of the bundle.
const DECLARATION = /^(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;

/** The names declared at the top level of a built (or bundled, unminified) file. */
export const declaredNames = (code) => new Set([...code.matchAll(DECLARATION)].map((m) => m[1]));

/**
 * Which of the built files (path to text) a bundle carries, with how many of their names it declares. A name that two built files
 * declare (each has its own private `MARK_ORDER`, say) says nothing about which of them it is, so only the names of one file count.
 */
export function carriedFiles(bundled, files) {
  const names = declaredNames(bundled);
  const declaredBy = new Map();
  for (const text of Object.values(files)) for (const n of declaredNames(text)) declaredBy.set(n, (declaredBy.get(n) ?? 0) + 1);
  const out = [];
  for (const [path, text] of Object.entries(files)) {
    const own = [...declaredNames(text)].filter((n) => names.has(n) && declaredBy.get(n) === 1);
    if (own.length > 0) out.push([path, own.length]);
  }
  return out;
}

/**
 * What is wrong with a probe's bundle. `forbid` is a list of path fragments, none of which may belong to a carried file; `only` is a list
 * of path fragments, and every name the bundle declares must be declared by a file that matches one.
 */
export function probeProblems(probe, bundled, files) {
  const carried = carriedFiles(bundled, files);
  const out = [];
  for (const fragment of probe.forbid ?? []) {
    const found = carried.filter(([path]) => path.includes(fragment));
    if (found.length > 0) out.push(`${probe.name}: the bundle carries ${found.map(([p, n]) => `${p} (${n} names)`).join(", ")}`);
  }
  if (probe.only) {
    const allowed = new Set();
    for (const [path, text] of Object.entries(files)) if (probe.only.some((f) => path.includes(f))) for (const n of declaredNames(text)) allowed.add(n);
    const extra = [...declaredNames(bundled)].filter((n) => !allowed.has(n));
    if (extra.length > 0) out.push(`${probe.name}: the bundle declares more than ${probe.only.join(", ")} has: ${extra.slice(0, 10).join(", ")}`);
  }
  if (out.length > 0) out.push(`  carried: ${carried.map(([p, n]) => `${p} ${n}`).join("; ")}`);
  return out;
}

/** Imports left in a bundle's output for the names it was told to leave out are not code of the package: take them away before asking whether anything is left. */
export function leftover(code, externals) {
  let rest = code;
  for (const name of externals) {
    const quoted = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    rest = rest.replace(new RegExp(`import\\s*(?:[^;]*?from)?\\s*["']${quoted}["']\\s*;?`, "g"), "");
  }
  return rest.replace(/export\s*\{\s*\}\s*;?/g, "").trim();
}

/**
 * What is wrong with what an entry leaves after bundling when nothing of it is used. An entry that is known to leave code (listed in
 * `knownImpure` with a reason and the most it may leave) may not leave more, and must be taken off the list once it leaves nothing.
 */
export function leftoverProblems(label, rest, known) {
  if (known === undefined) return rest === "" ? [] : [`${label}: importing it alone still leaves ${rest.length} bytes of code after bundling (without the sideEffects flag): ${rest.slice(0, 120).replace(/\s+/g, " ")}`];
  if (rest === "") return [`${label}: importing it alone leaves nothing now, so take it off "knownImpure" in tools/treeshake-probes.json`];
  if (rest.length > known.maxBytes) return [`${label}: importing it alone leaves ${rest.length} bytes after bundling, more than the ${known.maxBytes} it is known to leave (${known.reason}): ${rest.slice(0, 120).replace(/\s+/g, " ")}`];
  return [];
}

/** The probe a Node runs for each file: records what importing it touches. It prints one line of JSON. */
const PROBE = `
const WATCHED = ["window", "document", "navigator", "customElements", "HTMLElement", "Element", "Node", "localStorage", "sessionStorage", "fetch", "setTimeout", "setInterval", "queueMicrotask", "requestAnimationFrame", "addEventListener", "location", "matchMedia", "getComputedStyle", "MutationObserver", "ResizeObserver", "IntersectionObserver", "XMLHttpRequest", "WebSocket", "indexedDB"];
const BUILTINS = [Object, Function, Array, String, Number, Boolean, Symbol, Map, Set, WeakMap, WeakSet, Promise, RegExp, Date, Error, ArrayBuffer, Uint8Array, URL, EventTarget].map((c) => [c.name, c.prototype, c]).concat([["JSON", JSON], ["Math", Math], ["Reflect", Reflect]].map(([n, o]) => [n, o, o]));
const describe = (object) => new Map(Reflect.ownKeys(object).map((key) => [key, Object.getOwnPropertyDescriptor(object, key)]));
const same = (a, b) => Object.is(a.value, b.value) && a.get === b.get && a.set === b.set && a.writable === b.writable;
const before = describe(globalThis);
const protos = BUILTINS.flatMap(([name, proto, ctor]) => [[name + ".prototype", proto, describe(proto)], [name, ctor, describe(ctor)]]).filter(([, o]) => o);
const touched = [];
const missing = [];
for (const name of WATCHED) {
  const own = Object.getOwnPropertyDescriptor(globalThis, name);
  if (own && !own.configurable) continue;
  const value = own ? own.value : undefined;
  if (!own) missing.push(name);
  Object.defineProperty(globalThis, name, { configurable: true, get() { touched.push(name); return value; }, set(v) { touched.push(name + " (set)"); } });
}
const file = process.argv[1];
let threw = null;
let skipped = null;
try { await import(file); } catch (error) {
  if (error && error.code === "ERR_MODULE_NOT_FOUND") skipped = String(error.message).split("\\n")[0];
  else threw = String(error && error.message || error).split("\\n")[0];
}
for (const name of WATCHED) {
  const watched = Object.getOwnPropertyDescriptor(globalThis, name);
  if (missing.includes(name)) delete globalThis[name];
  else if (watched && before.get(name)) Object.defineProperty(globalThis, name, before.get(name));
}
const added = [];
const now = describe(globalThis);
for (const [key] of now) if (!before.has(key) && !String(key).startsWith("__")) added.push(String(key));
const changed = [];
for (const [label, object, was] of protos) {
  const is = describe(object);
  for (const [key, d] of is) if (!was.has(key) || !same(was.get(key), d)) changed.push(label + "." + String(key));
  for (const [key] of was) if (!is.has(key)) changed.push(label + "." + String(key) + " (removed)");
}
for (const [key, d] of before) if (now.has(key) && !same(d, now.get(key)) && !WATCHED.includes(String(key))) changed.push("globalThis." + String(key));
console.log(JSON.stringify({ threw, skipped, touched, added, changed }));
process.exit(0);
`;

const runProbe = (url) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", PROBE, url], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim().split("\n").pop());

/**
 * Imports `file` in a fresh Node and reports what it did. What Node does by itself on the same steps (it starts some things the first
 * time a global is looked at) is measured once with an empty module and taken away.
 */
let idle;
export function runPurityProbe(file) {
  idle ??= runProbe("data:text/javascript,");
  const result = runProbe(`file://${resolve(file)}`);
  const without = (list, noise) => (list ?? []).filter((name) => !(noise ?? []).includes(name));
  return { ...result, touched: without(result.touched, idle.touched), added: without(result.added, idle.added), changed: without(result.changed, idle.changed) };
}

/** The text of every built file of a copied package, by path from the copy ("dist/engine.js"). */
const builtFiles = (dir) => Object.fromEntries(readdirSync(join(dir, "dist"), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => [`dist/${f}`, readFileSync(join(dir, "dist", f), "utf8")]));

function main() {
  const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const config = JSON.parse(readFileSync(join(root, "tools/treeshake-probes.json"), "utf8"));
  const pack = process.env.RTE_PACK;
  const problems = [];
  const notes = [];
  const packages = readdirSync(join(root, "packages")).map((name) => {
    const dir = join(root, "packages", name);
    return { dir, meta: JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) };
  });
  const filesOf = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !`${e.parentPath}`.includes("node_modules")).map((e) => relative(dir, join(e.parentPath, e.name)));

  // Layer A
  for (const { dir, meta } of packages) {
    const files = filesOf(dir);
    problems.push(...sideEffectsProblems(meta, files));
    if (meta.name === "@rathkit/rte-core") problems.push(...budgetProblems(meta, config.unbudgeted));
  }
  for (const { dir, meta } of packages) {
    const files = filesOf(dir);
    const skip = sideEffectFiles(meta, files);
    for (const [subpath, file] of Object.entries(exportFiles(meta))) {
      if (skip.has(file) || !existsSync(join(dir, file))) {
        if (!existsSync(join(dir, file))) problems.push(`${meta.name} ${subpath}: ${file} is not built (run pnpm build)`);
        continue;
      }
      const result = runPurityProbe(join(dir, file));
      if (result.skipped) { notes.push(`${meta.name} ${subpath}: not imported (${result.skipped})`); continue; }
      problems.push(...purityProblems(`${meta.name} ${subpath}`, result, config.allowedReads?.[`${meta.name} ${subpath}`]));
    }
  }

  // Layer B
  if (!pack) {
    if (process.env.CI) problems.push("CI is set but RTE_PACK is not: the bundling checks are required here. Set RTE_PACK to the rkp pinned in tools/pack.ref.");
    else notes.push("bundling checks skipped: RTE_PACK is not set");
  } else {
    const ref = parsePackRef(readFileSync(join(root, "tools/pack.ref"), "utf8"));
    const wrong = packVersionProblem(execFileSync(pack, ["--version"], { encoding: "utf8" }), ref);
    if (wrong) problems.push(wrong);
    else {
      const scratch = mkdtempSync(join(tmpdir(), "rte-treeshake-"));
      try {
        // A copy of each package's dist beside a package.json that does not say sideEffects, so only the code decides what is kept.
        const copies = new Map();
        const copyOf = (dir) => {
          if (!copies.has(dir)) {
            const to = join(scratch, `p${copies.size}`);
            cpSync(join(dir, "dist"), join(to, "dist"), { recursive: true });
            writeFileSync(join(to, "package.json"), '{ "type": "module" }\n');
            copies.set(dir, to);
          }
          return copies.get(dir);
        };
        for (const { dir, meta } of packages) {
          const skip = sideEffectFiles(meta, filesOf(dir));
          for (const [subpath, file] of Object.entries(exportFiles(meta))) {
            if (skip.has(file) || !file.startsWith("dist/") || !existsSync(join(dir, file))) continue;
            const to = copyOf(dir);
            const entry = join(to, "probe-entry.js");
            writeFileSync(entry, `import "./${file}";\n`);
            const external = bareImports(join(dir, file));
            // Without code splitting the minifier inlines every import(), and the code it loads stays in the bundle; an entry that has
            // lazy parts is bundled with them cut out. Only the entry chunk is read then: a chunk the entry imports that lazy parts
            // share is there for them (the entry has no use for it), so its imports are not counted as code left behind.
            const split = lazyFiles(join(dir, file)).length > 0;
            const code = split ? bundleSplit(pack, entry, { external, cwd: to }).entry.replace(/import\s*["']\.\/[^"']+["']\s*;?/g, "") : bundle(pack, entry, { external, cwd: to }).code;
            const rest = leftover(code, external);
            problems.push(...leftoverProblems(`${meta.name} ${subpath}`, rest, config.knownImpure?.[`${meta.name} ${subpath}`]));
          }
        }
        for (const probe of config.probes) {
          const pkg = packages.find((p) => p.meta.name === probe.package);
          if (!pkg) { problems.push(`${probe.name}: no package ${probe.package}`); continue; }
          const to = copyOf(pkg.dir);
          const entry = join(to, `probe-${probe.name.replace(/\W+/g, "-")}.js`);
          const names = probe.names ? `{ ${probe.names.join(", ")} }` : "*";
          writeFileSync(entry, `export ${names} from "./${probe.entry}";\n`);
          const external = bareImports(join(pkg.dir, probe.entry));
          // "splitting": the bundle is cut where the code says import(), and only what loads with the entry is read, so a part that is
          // meant to load on first use fails the probe when something imports it statically again.
          const { code } = (probe.splitting ? bundleSplit : bundle)(pack, entry, { external, cwd: to, minify: false });
          const found = probeProblems(probe, code, builtFiles(to));
          if (probe.expectFail) {
            if (found.length === 0) problems.push(`${probe.name}: passes now, so remove its "expectFail" (${probe.expectFail})`);
            else notes.push(`${probe.name}: fails as expected (${probe.expectFail})`);
            continue;
          }
          if (found.length > 0) problems.push(...found);
        }
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    }
  }

  for (const note of notes) console.log(`treeshake: ${note}`);
  for (const problem of problems) console.log(`treeshake: ${problem}`);
  console.log(problems.length === 0 ? "treeshake: ok" : `treeshake: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  process.exit(problems.length === 0 ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
