// What a page that uses the editor can rely on (roadmap 1.13): the options, the events, the commands, the events of the element, the warning codes and the style
// tokens, each marked `stable` or `experimental`, in tools/stability.txt (`<Group>.<name> <status> :: <shape>`). docs/STABILITY.md carries the
// same marks between two markers, and docs/RELEASING.md has the rules ("Stability of the options, events, commands and tokens").
//   node tools/stability.mjs            fails when the built packages, the list or STABILITY.md differ (pnpm build first)
//   node tools/stability.mjs --update   rewrites the list and the page; a name that is new is `experimental` until its line says otherwise
// `pnpm check:api` compares the list with the one the last release shipped with: a stable name that is gone, changed or made experimental fails
// unless tools/api-breaks.txt accepts it (entry point `stability`). The plugin API has its own list (tools/plugin-api.mjs) and the same rule.
// Limit: an option's shape is its own declaration with the names of other types in it, a command is its name (what it takes is written in
// docs/COMMANDS.md), and a token is its name. A changed argument or a changed meaning is not seen here; say it in the changelog.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { bodyMembers, declaration, parseList, readIfThere, render, renderDoc, replaceBetween } from "./plugin-api.mjs";

const root = resolve(import.meta.dirname, "..");
const core = join(root, "packages/rte-core/dist");
const listFile = join(root, "tools/stability.txt");
const docFile = join(root, "docs/STABILITY.md");
export const START = "<!-- stability:start -->";
export const END = "<!-- stability:end -->";

export const GROUPS = [
  ["Option", "What `createEditor` takes (and so `<rte-editor>`, the wrappers and the compat packages): the editor's own options, the standard plugins' switches and the image policy."],
  ["Event", "What the editor reports, by name (`editor.on(name, listener)`). Every package reports the same five, spelled the way its framework does."],
  ["ElementEvent", "The events `<rte-editor>` sends on the page."],
  ["Command", "Every named command of the standard editor and the opt-in plugins (`editor.commands.run(name)`)."],
  ["WarningCode", "The codes a warning carries to `onWarning`, which a host can switch on."],
  ["Token", "The CSS custom properties the interface and the themes read and write."],
];

const HEADER = [
  "# What a page can rely on, name by name: `<Group>.<name> <status> :: <shape>`. Written by tools/stability.mjs --update; the status is the one thing to edit by hand.",
  "# `stable` names are held to the rules in docs/RELEASING.md (\"Stability of the options, events, commands and tokens\"); `experimental` ones may change in any release.",
  "",
];

/** The members of the interfaces that make the options of the standard editor, by name. */
function options() {
  const seen = new Map();
  for (const name of ["EditorOptions", "StandardPluginOptions", "ImagesOptions"]) {
    for (const [member, text] of bodyMembers(declaration(name).text)) if (!seen.has(member)) seen.set(member, text);
  }
  return [...seen].map(([member, shape]) => ({ key: `Option.${member}`, shape }));
}

const files = (dir, ext) => readdirSync(dir, { recursive: true }).filter((f) => typeof f === "string" && f.endsWith(ext)).sort().map((f) => join(dir, f));

/** The custom properties set in the stylesheets of the interface and the themes. */
function tokens() {
  const found = new Set();
  for (const pkg of ["rte-ui", "rte-themes"]) {
    const dir = join(root, "packages", pkg, "css");
    for (const file of files(dir, ".css")) for (const m of readFileSync(file, "utf8").matchAll(/(--rte-[a-z0-9-]+)\s*:/g)) found.add(m[1]);
  }
  return [...found].sort().map((name) => ({ key: `Token.${name}`, shape: "-" }));
}

/** The events the element sends: the names written in its built code, not the tag names. */
function elementEvents() {
  const found = new Set();
  const dir = join(root, "packages/rte-element/dist");
  for (const file of files(dir, ".js")) for (const m of readFileSync(file, "utf8").matchAll(/["'](rte-[a-z-]+)["']/g)) found.add(m[1]);
  for (const tag of ["rte-editor", "rte-toolbar", "rte-ui"]) found.delete(tag);
  return [...found].sort().map((name) => ({ key: `ElementEvent.${name}`, shape: "-" }));
}

/** The codes in `WARNING_CODES`, read from the built type file. */
function warningCodes() {
  const text = declaration("WARNING_CODES").text;
  return [...text.matchAll(/"([a-z-]+)"/g)].map((m) => ({ key: `WarningCode.${m[1]}`, shape: "-" }));
}

/** The names of the commands of an editor with the standard plugins and the opt-in ones, by building the engine without a page. */
async function commands() {
  const { createEngine } = await import(pathToFileURL(join(core, "index.js")).href);
  const { standardPlugins } = await import(pathToFileURL(join(core, "standard/index.js")).href);
  const engine = createEngine();
  for (const plugin of standardPlugins({})) engine.use(plugin);
  const optIn = [
    ["code", "codeBlocks", []],
    ["details", "details", []],
    ["markdown", "markdown", []],
    ["presets", "presets", [{ presets: [{ name: "note", label: "Note", class: "note" }] }]],
    ["fonts", "fonts", [{ families: [{ label: "Serif", value: "serif" }], sizes: [{ label: "Large", value: "1.25em" }] }]],
    ["embeds", "embeds", [{ providers: [] }]],
  ];
  for (const [entry, factory, args] of optIn) {
    const mod = await import(pathToFileURL(join(core, entry, "index.js")).href);
    // The markdown entry has no factory of its own: its plugin is in the plugin file.
    const make = mod[factory] ?? (await import(pathToFileURL(join(core, entry, "plugin.js")).href))[factory === "markdown" ? "markdownPlugin" : factory];
    if (typeof make === "function") engine.use(make(...args));
  }
  return engine.commands.list().map((c) => c.name).sort().map((name) => ({ key: `Command.${name}`, shape: "-" }));
}

/** Everything a page can rely on, as they are now: [{ key, shape }]. */
export async function current() {
  const events = bodyMembers(declaration("EditorEvents").text).map(([name, text]) => ({ key: `Event.${name}`, shape: text }));
  // `ready` is the constructor returning (and the element's `rte-ready`), so the events interface has no member for it.
  events.unshift({ key: "Event.ready", shape: "ready: the editor is built and usable; the payload is the editor" });
  return [...options(), ...events, ...elementEvents(), ...(await commands()), ...warningCodes(), ...tokens()];
}

const count = (list, status) => [...list.values()].filter((m) => m.status === status).length;

if (import.meta.main) {
  const update = process.argv.includes("--update");
  const members = await current();
  const onDisk = readIfThere(listFile);
  const previous = onDisk === undefined ? new Map() : parseList(onDisk);
  const text = render(members, previous, HEADER);
  const doc = readFileSync(docFile, "utf8");
  const nextDoc = replaceBetween(doc, renderDoc(parseList(text), GROUPS, START, END), START, END);
  if (update) {
    writeFileSync(listFile, text);
    writeFileSync(docFile, nextDoc);
    console.log(`stability: ${members.length} names written (${count(parseList(text), "stable")} stable)`);
  } else {
    const problems = [];
    if (onDisk !== text) {
      problems.push("tools/stability.txt differs from the built packages: review the change, then run `node tools/stability.mjs --update`");
      if (onDisk !== undefined) {
        const have = previous;
        const now = parseList(text);
        for (const key of now.keys()) if (!have.has(key)) problems.push(`  new: ${key}`);
        for (const key of have.keys()) if (!now.has(key)) problems.push(`  gone: ${key}`);
        for (const [key, m] of now) if (have.has(key) && have.get(key).shape !== m.shape) problems.push(`  changed (${have.get(key).status}): ${key}`);
      }
    }
    if (nextDoc !== doc) problems.push("docs/STABILITY.md does not carry the marks in tools/stability.txt: run `node tools/stability.mjs --update`");
    if (problems.length) {
      console.error(problems.join("\n"));
      process.exit(1);
    }
    console.log(`stability: ${members.length} names, ${count(parseList(text), "stable")} stable`);
  }
}
