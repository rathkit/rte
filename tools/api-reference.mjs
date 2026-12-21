// The API reference (roadmap 4.12): one Markdown page for every package, written from the built type files, with the doc comment of every
// export, its declaration, and the example from the package's README (which the framework checks and `check:packages` run). Further pages
// carry the options, the events, the commands, the plugin API and the style tokens with the stable/experimental marks. The pages are in
// docs/api/ and are published on the site; docs/api/index.json lists them, with every name, for a program.
//   node tools/api-reference.mjs            fails when docs/api/ is not what the built packages and docs write (pnpm build first)
//   node tools/api-reference.mjs --update   rewrites docs/api/
// Nothing in the pages is typed by hand: a name is there when it is exported, a description is its doc comment, and a name without one is
// listed in docs/api/index.json as undocumented, and the check fails for it (tools/exports.undocumented.txt is the shrinking list).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { exportsOf } from "./check-exports.mjs";
import { declarationEnd, parseList } from "./plugin-api.mjs";

const root = resolve(import.meta.dirname, "..");
const packagesDir = join(root, "packages");
const outDir = join(root, "docs/api");
export const SITE = "https://rathkit.com/docs/rte/api";

const read = (file) => readFileSync(file, "utf8");

// ---- reading declarations ------------------------------------------------------------------------------------------------------------

/** The doc comment that ends right before `index`, as { text, start } with the stars removed, or undefined. */
function docBefore(text, index) {
  const before = text.slice(0, index);
  const m = /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*$/.exec(before);
  if (!m) return undefined;
  const body = m[1]
    .split("\n")
    .map((line) => line.replace(/^\s*\* ?/, ""))
    .join("\n")
    .trim();
  return { text: body, start: m.index };
}

const resolveModule = (from, specifier) => {
  const base = resolve(dirname(from), specifier.replace(/\.(ts|js)$/, ""));
  for (const candidate of [`${base}.d.ts`, join(base, "index.d.ts")]) if (existsSync(candidate)) return candidate;
  return undefined;
};

const WORDS = "(interface|class|type|const|let|var|function|enum|namespace)";

/** Where `name` is declared, following re-exports: [{ kind, doc, code }] (several for an overloaded function), or [] when it is not found. */
export function declarationsOf(file, name, seen = new Set()) {
  const key = `${file}#${name}`;
  if (seen.has(key)) return [];
  seen.add(key);
  const text = read(file);
  const found = [];
  const re = new RegExp(`^(?:export\\s+)?(?:declare\\s+)?(?:abstract\\s+)?${WORDS}\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gm");
  for (const m of text.matchAll(re)) {
    const braces = m[1] === "interface" || m[1] === "class" || m[1] === "enum" || m[1] === "namespace";
    const end = declarationEnd(text, m.index + m[0].length, braces);
    const doc = docBefore(text, m.index);
    found.push({ kind: m[1], doc: doc?.text, code: text.slice(m.index, end).trim() });
  }
  if (found.length) return found;
  // A re-export: `export { a, b as name } from "./x"`, `export type { ... }`, `export * from "./x"`.
  for (const m of text.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}(?:\s+from\s+"([^"]+)")?;/gm)) {
    for (const part of m[1].split(",")) {
      const [from, as] = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      if ((as ?? from) !== name) continue;
      const target = m[2] ? resolveModule(file, m[2]) : file;
      if (!target) continue;
      const got = declarationsOf(target, from, seen);
      if (got.length) return got;
    }
  }
  // A name that was imported and exported again: `import { type A } from "./a"; export { type A }`.
  for (const m of text.matchAll(/^import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)";/gm)) {
    for (const part of m[1].split(",")) {
      const [from, as] = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      if ((as ?? from) !== name) continue;
      const target = resolveModule(file, m[2]);
      const got = target ? declarationsOf(target, from, seen) : [];
      if (got.length) return got;
    }
  }
  for (const m of text.matchAll(/^export\s+\*\s+from\s+"([^"]+)";/gm)) {
    const target = resolveModule(file, m[1]);
    const got = target ? declarationsOf(target, name, seen) : [];
    if (got.length) return got;
  }
  return [];
}

// ---- reading what a doc comment says --------------------------------------------------------------------------------------------------

/** A doc comment as { text, deprecated, examples }: its prose, the `@deprecated` note, and the code of each `@example`. */
export function parseDoc(doc) {
  if (!doc) return { text: "", deprecated: undefined, examples: [] };
  const lines = doc.split("\n");
  const prose = [];
  const tags = [];
  for (const line of lines) {
    const tag = /^@(\w+)\s*(.*)$/.exec(line);
    if (tag) tags.push({ name: tag[1], lines: [tag[2]] });
    else if (tags.length) tags.at(-1).lines.push(line);
    else prose.push(line);
  }
  const deprecated = tags.find((t) => t.name === "deprecated")?.lines.join(" ").trim();
  const examples = tags
    .filter((t) => t.name === "example")
    .map((t) => t.lines.join("\n").replace(/^\s*```\w*\n?/, "").replace(/\n?```\s*$/, "").trim())
    .filter(Boolean);
  const rest = tags.filter((t) => !["deprecated", "example"].includes(t.name)).map((t) => `@${t.name} ${t.lines.join(" ").trim()}`);
  return { text: [prose.join("\n").trim(), ...rest].filter(Boolean).join("\n\n"), deprecated, examples };
}

/** The members of an interface or class, each with its doc comment: [{ name, doc, code }]. */
export function membersWithDocs(code) {
  const open = code.indexOf("{");
  const body = code.slice(open + 1, code.lastIndexOf("}"));
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "/" && body[i + 1] === "*") {
      i = body.indexOf("*/", i) + 1;
      continue;
    }
    if (c === "=" && body[i + 1] === ">") {
      i++;
      continue;
    }
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) depth--;
    else if (c === ";" && depth === 0) {
      out.push(body.slice(start, i));
      start = i + 1;
    }
  }
  if (body.slice(start).trim()) out.push(body.slice(start));
  return out.flatMap((raw) => {
    const doc = /^\s*\/\*\*((?:(?!\*\/)[\s\S])*)\*\//.exec(raw);
    const text = doc ? raw.slice(doc[0].length) : raw;
    const squashed = text.replace(/\s+/g, " ").trim();
    const name = /^(?:readonly\s+|static\s+|get\s+|set\s+|public\s+)*([A-Za-z_$][\w$]*)/.exec(squashed)?.[1];
    if (!name || /^(private|protected|constructor)$/.test(name) || squashed.startsWith("#")) return [];
    return [{ name, doc: doc ? doc[1].split("\n").map((l) => l.replace(/^\s*\* ?/, "")).join("\n").trim() : undefined, code: squashed }];
  });
}

// ---- Markdown ---------------------------------------------------------------------------------------------------------------------------

const slug = (name) => name.replace(/^@rathkit\//, "");
const esc = (text) => text.split("|").join("\\|").replace(/\n+/g, " ");
const firstSentence = (text) => (/^[\s\S]*?[.!?](?=\s|$)/.exec(text.replace(/\n+/g, " "))?.[0] ?? text.replace(/\n+/g, " ")).trim();
const NOTICE = "<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->";
const page = (title, description, body) => `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\n---\n\n${NOTICE}\n\n${body.trim()}\n`;
const fence = (code, lang = "ts") => `\`\`\`${lang}\n${code}\n\`\`\``;

/** The Example block of a package README: { lang, code } or undefined. */
function readmeExample(dir) {
  const m = /## Example\n\n```(\w*)\n([\s\S]*?)\n```/.exec(read(join(dir, "README.md")));
  return m ? { lang: m[1] || "ts", code: m[2] } : undefined;
}

/** Entry points of a package: [{ subpath, specifier, file }] for the ones with types. */
function entryPoints(dir, pkg) {
  const out = [];
  for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
    const types = typeof target === "object" ? target.types : undefined;
    if (!types) continue;
    out.push({ subpath, specifier: subpath === "." ? pkg.name : `${pkg.name}${subpath.slice(1)}`, file: join(dir, types) });
  }
  return out;
}

/** The pages for the packages, and the list of what each documents: { pages: Map<file, text>, index: [...] }. */
function packagePages() {
  const pages = new Map();
  const index = [];
  const undocumented = [];
  for (const dirName of readdirSync(packagesDir).sort()) {
    const dir = join(packagesDir, dirName);
    if (!existsSync(join(dir, "package.json"))) continue;
    const pkg = JSON.parse(read(join(dir, "package.json")));
    // No version here: the release bumps every version after the pages are checked in, so a stamp would be wrong from the first release on. The pages at a release tag are that release's.
    const lines = [`\`${pkg.name}\``, "", pkg.description ?? "", ""];
    const example = existsSync(join(dir, "README.md")) ? readmeExample(dir) : undefined;
    const entries = entryPoints(dir, pkg);
    if (entries.length > 1) {
      lines.push("## Entry points", "", "| Import | Names |", "| --- | --- |");
      for (const e of entries) lines.push(`| \`${e.specifier}\` | ${exportsOf(e.file).size} |`);
      lines.push("");
    }
    if (example) lines.push("## Example", "", "This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.", "", fence(example.code, example.lang), "");
    const names = [];
    for (const e of entries) {
      lines.push(`## \`${e.specifier}\``, "");
      const exported = [...exportsOf(e.file)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      if (exported.length === 0) lines.push("Nothing is exported from here by name (a stylesheet or a module that defines elements when it is imported).", "");
      for (const [name, info] of exported) {
        const decls = declarationsOf(e.file, name);
        const doc = parseDoc(decls[0]?.doc);
        lines.push(`### \`${name}\``, "", `${info.kind === "value" ? decls[0]?.kind === "const" ? "Constant" : decls[0]?.kind === "function" ? "Function" : decls[0]?.kind === "class" ? "Class" : "Value" : decls[0]?.kind === "interface" ? "Interface" : "Type"}. Import it from \`${e.specifier}\`.`, "");
        if (doc.deprecated !== undefined) lines.push(`**Deprecated.** ${doc.deprecated}`, "");
        if (doc.text) lines.push(doc.text, "");
        else undocumented.push(`${e.specifier} ${name}`);
        if (decls.length) lines.push(fence(decls.map((d) => d.code).join("\n")), "");
        for (const ex of doc.examples) lines.push("Example:", "", fence(ex), "");
        names.push({ specifier: e.specifier, name, kind: info.kind, described: Boolean(doc.text), examples: doc.examples.length });
      }
    }
    pages.set(`${slug(pkg.name)}.md`, page(pkg.name, pkg.description ?? `The API of ${pkg.name}.`, lines.join("\n")));
    // The index is for every reader, so a compatibility package is described there without the name of what it replaces (its own page has it).
    const summary = /^@rathkit\/rte-compat-(?!core$)/.test(pkg.name) ? "A compatibility package: moves a page to this editor in steps, from the settings the page already has." : pkg.description ?? "";
    index.push({ package: pkg.name, page: `${slug(pkg.name)}`, description: summary, names });
  }
  return { pages, index, undocumented };
}

// ---- the pages that cut across the packages -------------------------------------------------------------------------------------------

const stabilityMarks = () => parseList(read(join(root, "tools/stability.txt")));
const pluginMarks = () => parseList(read(join(root, "tools/plugin-api.txt")));
const statusOf = (marks, key) => marks.get(key)?.status ?? "unlisted";

/**
 * The rows that describe commands, in the tables of the docs: Map<command name, { takes, does, doc }>. A row counts when its first cell holds
 * the name in backticks (several names may share a row). The page that lists a command first (COMMANDS.md, then the page of its feature)
 * wins, and a row with three cells is read as name, what it takes and what it does; with two, as name and what it does.
 */
function commandDocs() {
  const map = new Map();
  const files = ["COMMANDS.md", ...readdirSync(join(root, "docs")).filter((f) => f.endsWith(".md") && !["COMMANDS.md", "RELEASING.md", "STABILITY.md", "ROADMAP.md"].includes(f)).sort()];
  for (const file of files) {
    for (const line of read(join(root, "docs", file)).split("\n")) {
      if (!line.startsWith("|") || /^\|\s*-/.test(line)) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 2 || /^(Command|Plugin)\b/.test(cells[0])) continue;
      for (const m of cells[0].matchAll(/`([a-z]+(?:\.[a-zA-Z]+)+)`/g)) {
        if (map.has(m[1])) continue;
        map.set(m[1], cells.length >= 3 ? { takes: cells[1], does: cells.slice(2).join(" | "), doc: file } : { takes: "", does: cells[1], doc: file });
      }
    }
  }
  return map;
}

/** The warning codes table in docs/ERRORS.md: Map<code, { when, then }>. */
function warningDocs() {
  const text = read(join(root, "docs/ERRORS.md"));
  const start = text.indexOf("\n## Warning codes\n");
  const end = text.indexOf("\n## ", start + 1);
  const map = new Map();
  for (const line of text.slice(start, end === -1 ? undefined : end).split("\n").filter((l) => l.startsWith("|")).slice(2)) {
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    map.set(cells[0].replaceAll("`", ""), { when: cells[1], then: cells[2] ?? "" });
  }
  return map;
}

function membersOf(interfaces) {
  const out = [];
  for (const name of interfaces) {
    const decl = declarationsOf(join(root, "packages/rte-core/dist/index.d.ts"), name)[0] ?? findAnywhere(name);
    if (!decl) throw new Error(`${name}: not found in the built types`);
    out.push(...membersWithDocs(decl.code));
  }
  return out;
}

/** A declaration anywhere in rte-core's built types (the types that are not exported by name still have one). */
function findAnywhere(name) {
  const base = join(packagesDir, "rte-core/dist");
  for (const f of readdirSync(base, { recursive: true }).filter((x) => typeof x === "string" && x.endsWith(".d.ts")).sort()) {
    const got = declarationsOf(join(base, f), name);
    if (got.length) return got[0];
  }
  return undefined;
}

function tableRows(rows) {
  return rows.map((r) => `| ${r.map((c) => esc(String(c ?? ""))).join(" | ")} |`);
}

/** Pages on options, events, commands, warnings, tokens and the plugin API. */
function crossPages() {
  const marks = stabilityMarks();
  const plugin = pluginMarks();
  const pages = new Map();
  const missing = [];

  // Options.
  const seen = new Set();
  const optionRows = [];
  for (const m of membersOf(["EditorOptions", "StandardPluginOptions", "ImagesOptions"])) {
    if (seen.has(m.name)) continue;
    seen.add(m.name);
    const doc = parseDoc(m.doc);
    if (!doc.text) missing.push(`Option.${m.name}`);
    optionRows.push([`\`${m.name}\``, statusOf(marks, `Option.${m.name}`), firstSentence(doc.text), `\`${m.code}\``]);
  }
  pages.set("options.md", page("Options", "Every option the standard editor takes, with its type and whether it is stable.", [
    "What `createEditor` takes, and so `<rte-editor>`, the framework wrappers and the compat packages. Each option is `stable` or `experimental`: see [Stability](STABILITY).", "",
    "| Option | Status | What it does | Type |", "| --- | --- | --- | --- |", ...tableRows(optionRows), "",
    "The options of each optional plugin (tables, lists, images and the rest) are on the page of its entry point, in the package page for `@rathkit/rte-core`.",
  ].join("\n")));

  // Events.
  const eventRows = [];
  for (const m of membersOf(["EditorEvents"])) {
    const doc = parseDoc(m.doc);
    if (!doc.text) missing.push(`Event.${m.name}`);
    eventRows.push([`\`${m.name}\``, statusOf(marks, `Event.${m.name}`), firstSentence(doc.text), `\`${m.code}\``]);
  }
  const elementEvents = [...marks].filter(([k]) => k.startsWith("ElementEvent.")).map(([k, v]) => [`\`${k.slice(13)}\``, v.status]);
  pages.set("events.md", page("Events", "What the editor reports, and the events the element sends, with the payload of each.", [
    "`ready` is the constructor returning, and the element's `rte-ready`; the rest are in the table. The same five are reported by every package, spelled the way its framework spells them (see [Events and options](EVENTS)).", "",
    "| Event | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows([["`ready`", statusOf(marks, "Event.ready"), "The editor is built and usable. The payload is the editor.", "`ready`"], ...eventRows]), "",
    "## Events of `<rte-editor>`", "", "| Event | Status |", "| --- | --- |", ...tableRows(elementEvents),
  ].join("\n")));

  // Commands.
  const docs = commandDocs();
  const commandRows = [];
  for (const [key, v] of [...marks].filter(([k]) => k.startsWith("Command."))) {
    const name = key.slice(8);
    const d = docs.get(name);
    if (!d) missing.push(key);
    commandRows.push([`\`${name}\``, v.status, d?.takes ?? "", d ? `${d.does} ([${d.doc.replace(/\.md$/, "")}](${d.doc.replace(/\.md$/, "")}))` : ""]);
  }
  pages.set("commands.md", page("Commands", "Every named command of the editor, with what it takes and whether it is stable.", [
    "Everything the editor does to a document is a named command: `editor.commands.run(name, argument)`. Each is `stable` or `experimental`: see [Stability](STABILITY). The descriptions are the ones in [Commands](COMMANDS) and in the page of each feature.", "",
    "| Command | Status | Takes | What it does |", "| --- | --- | --- | --- |", ...tableRows(commandRows),
  ].join("\n")));

  // Warning codes.
  const warnings = warningDocs();
  const warningRows = [...marks].filter(([k]) => k.startsWith("WarningCode.")).map(([k, v]) => {
    const name = k.slice(12);
    if (!warnings.has(name)) missing.push(k);
    return [`\`${name}\``, v.status, warnings.get(name)?.when ?? "", warnings.get(name)?.then ?? ""];
  });
  pages.set("warnings.md", page("Warning codes", "The codes a warning carries to onWarning, and what the editor does after each.", [
    "A problem the editor carried on from is reported to `onWarning`, never thrown. The `code` is stable and can be switched on (see [Errors](ERRORS)).", "",
    "| Code | Status | When | What happens |", "| --- | --- | --- | --- |", ...tableRows(warningRows),
  ].join("\n")));

  // Tokens.
  const tokenRows = [...marks].filter(([k]) => k.startsWith("Token.")).map(([k, v]) => [`\`${k.slice(6)}\``, v.status]);
  pages.set("tokens.md", page("Style tokens", "The CSS custom properties the interface and the themes read and write.", [
    "Set these on `rte-ui` or any element above it to change how the interface looks. Each is `stable` or `experimental`: see [Stability](STABILITY). How the themes use them is in [The interface](UI).", "",
    "| Token | Status |", "| --- | --- |", ...tableRows(tokenRows),
  ].join("\n")));

  // The plugin API.
  const rows = (group, interfaces) => {
    const list = [];
    for (const m of membersOf(interfaces)) {
      const doc = parseDoc(m.doc);
      const key = `${group}.${m.name}`;
      if (!plugin.has(key)) continue;
      if (!doc.text) missing.push(key);
      list.push([`\`${m.name}\``, statusOf(plugin, key), firstSentence(doc.text), `\`${m.code}\``]);
    }
    return list;
  };
  const hookRows = [];
  for (const [key, v] of [...plugin].filter(([k]) => k.startsWith("Hook."))) {
    const name = key.slice(5);
    const decl = findAnywhere(name);
    const doc = parseDoc(decl?.doc);
    if (!doc.text) missing.push(key);
    hookRows.push([`\`${name}\``, v.status, firstSentence(doc.text), `\`${decl?.code.replace(/\s+/g, " ") ?? ""}\``]);
  }
  const editorHandle = [];
  const engineMembers = new Map(membersWithDocs(findAnywhere("Engine").code).map((m) => [m.name, m]));
  for (const [key, v] of [...plugin].filter(([k]) => k.startsWith("EditorHandle."))) {
    const m = engineMembers.get(key.slice(13));
    const doc = parseDoc(m?.doc);
    if (!doc.text) missing.push(key);
    editorHandle.push([`\`${key.slice(13)}\``, v.status, firstSentence(doc.text), `\`${m?.code ?? ""}\``]);
  }
  const opsRows = [...plugin].filter(([k]) => k.startsWith("Ops.")).map(([k, v]) => [`\`${k.slice(4)}\``, v.status, `\`${v.shape.replace(/^export declare (const|function) /, "")}\``]);
  pages.set("plugin-api.md", page("Plugin API", "Every member of the plugin API: what a plugin is, what it is given, and what it hands back.", [
    "A plugin is an object with an `id`, the `api` versions it supports and a `setup(host)` function. Each member is `stable` or `experimental`; the rule is in [Plugins](PLUGINS) and `RELEASING.md`.", "",
    "## Plugin", "", "| Member | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows(rows("Plugin", ["Plugin"])), "",
    "## PluginHost", "", "What a plugin is handed when it is set up.", "", "| Member | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows(rows("PluginHost", ["PluginHost"])), "",
    "## EditorHandle", "", "What a plugin sees of the editor.", "", "| Member | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows(editorHandle), "",
    "## ViewHost", "", "What the browser view hands the part of a plugin that draws on the page.", "", "| Member | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows(rows("ViewHost", ["ViewHost"])), "",
    "## Hooks", "", "The functions and objects a plugin hands to the host.", "", "| Type | Status | What it is | Declared as |", "| --- | --- | --- | --- |", ...tableRows(hookRows), "",
    "## Ops", "", "The editing toolkit, `host.ops`. Every function is experimental.", "", "| Function | Status | Declared as |", "| --- | --- | --- |", ...tableRows(opsRows),
  ].join("\n")));

  return { pages, missing };
}

/** The index page. */
function indexPage(index) {
  const rows = index.map((p) => `| [\`${p.package}\`](${p.page}) | ${esc(p.description)} | ${p.names.length} |`);
  return page("API reference", "Every export of every package, the options, events, commands, warning codes, style tokens and the plugin API.", [
    "Written from the built packages, so the pages at a release's tag are the API of that release. Every name is on a page; a name that is exported but not described is listed as undocumented in `index.json`, and a check fails for it.", "",
    "## By topic", "",
    "- [Options](options): what `createEditor` takes.",
    "- [Events](events): what the editor reports, and the element's events.",
    "- [Commands](commands): every command by name.",
    "- [Warning codes](warnings): what `onWarning` is given.",
    "- [Style tokens](tokens): the CSS custom properties.",
    "- [Plugin API](plugin-api): the plugin, the host, the hooks and the toolkit.",
    "- [Stability](STABILITY): which of these are stable.", "",
    "## By package", "", "| Package | What it is | Names |", "| --- | --- | --- |", ...rows,
  ].join("\n"));
}

/** Everything docs/api/ holds: Map<file name, text>, and what is wrong. */
export function build() {
  const { pages, index, undocumented } = packagePages();
  const cross = crossPages();
  for (const [file, text] of cross.pages) pages.set(file, text);
  pages.set("index.md", indexPage(index));
  const json = { generatedBy: "tools/api-reference.mjs", site: SITE, packages: index, undocumented, missingDescriptions: cross.missing };
  pages.set("index.json", `${JSON.stringify(json, null, 2)}\n`);
  return { pages, undocumented, missing: cross.missing };
}

if (import.meta.main) {
  const update = process.argv.includes("--update");
  const { pages, undocumented, missing } = build();
  const problems = [];
  if (update) {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    for (const [file, text] of pages) writeFileSync(join(outDir, file), text);
    const undescribed = [...undocumented.map((n) => `export ${n}`), ...missing.map((n) => `member ${n}`)];
    writeFileSync(join(root, "tools/api-undescribed.txt"), undescribed.length ? `${undescribed.join("\n")}\n` : "");
    console.log(`api reference: ${pages.size} files written, ${undocumented.length} exports without a description, ${missing.length} members without one`);
  } else {
    const have = existsSync(outDir) ? new Set(readdirSync(outDir)) : new Set();
    const stale = [...pages].filter(([file, text]) => !have.has(file) || read(join(outDir, file)) !== text).map(([file]) => file);
    const extra = [...have].filter((file) => !pages.has(file));
    if (stale.length || extra.length) problems.push(`docs/api/ is not what the built packages and docs write: run \`node tools/api-reference.mjs --update\`\n${[...stale.map((f) => `  differs: ${f}`), ...extra.map((f) => `  extra: ${f}`)].join("\n")}`);
    const allowed = new Set(existsSync(join(root, "tools/api-undescribed.txt")) ? read(join(root, "tools/api-undescribed.txt")).split("\n").filter(Boolean) : []);
    const all = [...undocumented.map((n) => `export ${n}`), ...missing.map((n) => `member ${n}`)];
    const fresh = all.filter((n) => !allowed.has(n));
    if (fresh.length) problems.push(`in the API reference with no description (write a doc comment, or the line in the page it is read from):\n${fresh.map((n) => `  ${n}`).join("\n")}`);
    const gone = [...allowed].filter((n) => !all.includes(n));
    if (gone.length) problems.push(`described now: remove from tools/api-undescribed.txt:\n${gone.map((n) => `  ${n}`).join("\n")}`);
    if (problems.length) {
      console.error(problems.join("\n"));
      process.exit(1);
    }
    console.log(`api reference: ${pages.size} files, ${all.length} names still without a description (listed in tools/api-undescribed.txt)`);
  }
}
