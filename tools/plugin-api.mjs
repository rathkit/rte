// The plugin API, member by member (roadmap 1.11): what a plugin is given and what it may give back, each marked `stable` or `experimental`,
// with the shape it has now. The list is tools/plugin-api.txt, one line per member: `<Group>.<member> <status> :: <shape>`. docs/PLUGINS.md
// carries the same statuses between two markers.
//   node tools/plugin-api.mjs            fails when the built type files, the list or PLUGINS.md differ (pnpm build first)
//   node tools/plugin-api.mjs --update   rewrites the list and PLUGINS.md; a member that is new is `experimental` until its line says otherwise
// A change of shape shows up in review as a changed line. A change to a `stable` line is a break: `pnpm check:api` compares this list with
// the one the last release shipped with, and fails unless tools/api-breaks.txt accepts it (entry point `plugin-api`). The rule that decides
// when PLUGIN_API_VERSION moves is in docs/RELEASING.md.
// Limit: a member's shape is its own declaration as written, with the names of other types in it. A change inside such a type (a new
// required field of `Block`) is not seen here; the document model and the commands are covered by the options and events policy.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "packages/rte-core/dist");
const listFile = join(root, "tools/plugin-api.txt");
const docFile = join(root, "docs/PLUGINS.md");
export const START = "<!-- plugin-api:start -->";
export const END = "<!-- plugin-api:end -->";

/** Where each group of members comes from, and what a reader should know about it. */
export const GROUPS = [
  ["Plugin", "What a plugin is: its name, the API it needs, how it is set up, and the part that draws on the page."],
  ["PluginHost", "What a plugin is handed when it is set up, and can add to."],
  ["EditorHandle", "What a plugin sees of the editor: the same object a host gets, nothing more."],
  ["ViewHost", "What the browser view hands the part of a plugin that draws on the page."],
  ["Hook", "The shape of each function a plugin hands back, and of the objects it adds."],
  ["Ops", "The editing toolkit, so a plugin does not import the editor."],
];

/** The type names that are hooks: what a plugin hands to the host. */
const HOOKS = [
  "CommandDef", "KeyBinding", "PasteHandler", "PasteTransform", "FileHandler", "CopyFormatter", "Normalizer", "TextTrigger", "ContainerBehavior",
  "UiItem", "UiSlot", "ViewExtension",
];

/** The text of a file, or undefined when it is not there (one read, so the file cannot go between a check and the read). */
export function readIfThere(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return undefined;
    throw error;
  }
}

const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
const squash = (text) => text.replace(/\s+/g, " ").replace(/\s*([;,])\s*/g, "$1 ").replace(/ ([)\]}])/g, "$1").replace(/([({[]) /g, "$1").trim();

let sources;
function allSources() {
  sources ??= readdirSync(dist, { recursive: true })
    .filter((f) => typeof f === "string" && f.endsWith(".d.ts"))
    .sort()
    .map((f) => strip(readFileSync(join(dist, f), "utf8")));
  return sources;
}

/** Index one past the end of the declaration that starts at `from` (an interface or class: its closing brace; the rest: the `;`). */
export function declarationEnd(text, from, braces) {
  let depth = 0;
  let seenBrace = false;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === "=" && text[i + 1] === ">") {
      i++;
      continue;
    }
    if (c === "(" || c === "[" || c === "{" || c === "<") {
      depth++;
      if (c === "{") seenBrace = true;
    } else if (c === ")" || c === "]" || c === "}" || c === ">") {
      depth--;
      if (depth === 0 && c === "}" && braces && seenBrace) return i + 1;
    } else if (c === ";" && depth === 0) return i + 1;
  }
  throw new Error("a declaration does not end");
}

/** The text of the declaration of `name` (interface, class, type, const or function) in the built type files. */
export function declaration(name) {
  for (const text of allSources()) {
    const m = new RegExp(`^(?:export\\s+)?(?:declare\\s+)?(interface|class|type|const|function)\\s+${name}\\b`, "m").exec(text);
    if (!m) continue;
    const braces = m[1] === "interface" || m[1] === "class";
    return { kind: m[1], text: text.slice(m.index, declarationEnd(text, m.index + m[0].length, braces)) };
  }
  throw new Error(`${name}: no declaration in the built type files (pnpm build first)`);
}

/** The members of an interface, class or object type written as `{ ... }`, as [name, text] with the text squashed. */
export function bodyMembers(text) {
  const open = text.indexOf("{");
  const body = text.slice(open + 1, text.lastIndexOf("}"));
  const list = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "=" && body[i + 1] === ">") {
      i++;
      continue;
    }
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) depth--;
    else if (c === ";" && depth === 0) {
      list.push(body.slice(start, i));
      start = i + 1;
    }
  }
  if (body.slice(start).trim()) list.push(body.slice(start));
  return list
    .map((raw) => squash(raw))
    .filter((m) => m && !/^(private|protected|#|constructor)/.test(m))
    .map((m) => [/^(?:readonly\s+|static\s+|get\s+|set\s+)*([A-Za-z_$][\w$]*)/.exec(m)?.[1] ?? m, m.replace(/^public\s+/, "")]);
}

const lineFor = (group, member, shape) => ({ key: `${group}.${member}`, shape });

/** Every member of the plugin API as they are now: [{ key, shape }]. */
export function current() {
  const out = [];
  for (const group of ["Plugin", "PluginHost", "ViewHost"]) {
    for (const [name, text] of bodyMembers(declaration(group).text)) out.push(lineFor(group, name, text));
  }
  // EditorHandle is a Pick of the engine: its members are the picked names, with the shapes the engine gives them.
  const pick = [...declaration("EditorHandle").text.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  const engine = new Map(bodyMembers(declaration("Engine").text));
  for (const name of pick) {
    if (!engine.has(name)) throw new Error(`EditorHandle names ${name}, which Engine does not have`);
    out.push(lineFor("EditorHandle", name, engine.get(name)));
  }
  for (const name of HOOKS) out.push(lineFor("Hook", name, squash(declaration(name).text)));
  const ops = bodyMembers(declaration("ops").text);
  for (const [name, text] of ops) {
    const via = /:\s*typeof\s+(\w+)$/.exec(text)?.[1];
    out.push(lineFor("Ops", name, via ? squash(declaration(via).text) : text));
  }
  return out;
}

/** Parses the list: Map<key, { status, shape }>. */
export function parseList(text) {
  const map = new Map();
  for (const raw of text.split("\n")) {
    if (!raw.trim() || raw.startsWith("#")) continue;
    const m = /^(\S+) (stable|experimental) :: (.*)$/.exec(raw);
    if (!m) throw new Error(`plugin-api.txt: cannot read the line: ${raw.slice(0, 80)}`);
    map.set(m[1], { status: m[2], shape: m[3] });
  }
  return map;
}

const HEADER = [
  "# The plugin API, member by member: `<Group>.<member> <status> :: <shape>`. Written by tools/plugin-api.mjs --update; the status is the one thing to edit by hand.",
  "# `stable` members are held to the rule in docs/RELEASING.md (\"The plugin API\"); `experimental` ones may change in any release.",
  "",
];

/** The list as text, taking each member's status from `previous` (a new member is experimental). */
export function render(members, previous = new Map(), header = HEADER) {
  return `${[...header, ...members.map((m) => `${m.key} ${previous.get(m.key)?.status ?? "experimental"} :: ${m.shape}`)].join("\n")}\n`;
}

/** The table PLUGINS.md carries between the markers. */
export function renderDoc(list, groups = GROUPS, start = START, end = END) {
  const lines = [start, ""];
  for (const [group, about] of groups) {
    const rows = [...list].filter(([key]) => key.startsWith(`${group}.`));
    lines.push(`**${group}**: ${about}`, "", "| Member | Status |", "| --- | --- |");
    for (const [key, { status }] of rows) lines.push(`| \`${key.slice(group.length + 1)}\` | ${status} |`);
    lines.push("");
  }
  lines.push(end);
  return lines.join("\n");
}

export const replaceBetween = (doc, block, start = START, end = END) => {
  const a = doc.indexOf(start);
  const b = doc.indexOf(end);
  if (a < 0 || b < a) throw new Error(`the page needs the two markers ${start} and ${end}`);
  return doc.slice(0, a) + block + doc.slice(b + end.length);
};

/**
 * The stable members of `before` that are gone, changed or no longer stable in `after`: [{ specifier: "plugin-api", name, what }].
 * `before` and `after` are parsed lists.
 */
export function stableBreaks(before, after) {
  const found = [];
  for (const [key, was] of before) {
    if (was.status !== "stable") continue;
    const now = after.get(key);
    if (!now) found.push({ specifier: "plugin-api", name: key, what: "the stable member is gone" });
    else if (now.status !== "stable") found.push({ specifier: "plugin-api", name: key, what: "is no longer stable" });
    else if (now.shape !== was.shape) found.push({ specifier: "plugin-api", name: key, what: `the stable member changed shape\n      was ${was.shape}\n      now ${now.shape}` });
  }
  return found;
}

if (import.meta.main) {
  const update = process.argv.includes("--update");
  const members = current();
  const onDisk = readIfThere(listFile);
  const previous = onDisk === undefined ? new Map() : parseList(onDisk);
  const text = render(members, previous);
  const doc = readFileSync(docFile, "utf8");
  const nextDoc = replaceBetween(doc, renderDoc(parseList(text)));
  if (update) {
    writeFileSync(listFile, text);
    writeFileSync(docFile, nextDoc);
    console.log(`plugin-api: ${members.length} members written (${[...parseList(text).values()].filter((m) => m.status === "stable").length} stable)`);
  } else {
    const problems = [];
    if (onDisk !== text) {
      problems.push("tools/plugin-api.txt differs from the built types: review the change, then run `node tools/plugin-api.mjs --update`");
      if (onDisk !== undefined) {
        const have = previous;
        const now = parseList(text);
        for (const key of now.keys()) if (!have.has(key)) problems.push(`  new: ${key}`);
        for (const key of have.keys()) if (!now.has(key)) problems.push(`  gone: ${key}`);
        for (const [key, m] of now) if (have.has(key) && have.get(key).shape !== m.shape) problems.push(`  changed (${have.get(key).status}): ${key}`);
      }
    }
    if (nextDoc !== doc) problems.push("docs/PLUGINS.md does not carry the statuses in tools/plugin-api.txt: run `node tools/plugin-api.mjs --update`");
    if (problems.length) {
      console.error(problems.join("\n"));
      process.exit(1);
    }
    console.log(`plugin-api: ${members.length} members, ${[...parseList(text).values()].filter((m) => m.status === "stable").length} stable`);
  }
}
