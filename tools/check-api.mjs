// The compatibility check between releases (roadmap 1.12): compares what the packages export now with what the last release exported,
// and fails on a break that is not listed in tools/api-breaks.txt.
//   node tools/check-api.mjs [--base <tag>]   (pnpm build first)
// The last release is the nearest version tag (v*) the current commit builds on, not counting a tag on the current commit itself, so the
// release workflow, which runs on the tagged commit, compares with the release before. Its surface is the export list it shipped with
// (tools/exports.snapshot.txt at that tag); the current surface is read from the built type files, the same way check-exports.mjs reads it.
// A break is an entry point that is gone, a name that is gone from an entry point, or a name that was a value and is now only a type (code
// that called it no longer compiles). New entry points and new names are not breaks.
// An accepted break is one line in tools/api-breaks.txt: the release it breaks from, the entry point, the name (or * for the whole entry
// point), and why. A line names the release it breaks from, so it stops applying once the next release is out. A listed break that did
// not happen fails too, so the list stays true.
// The plugin API and the options, events, commands and tokens are compared too: a member marked `stable` in tools/plugin-api.txt at the last release must still be there, still stable and with the same shape
// (entry point `plugin-api`, the name `PluginHost.command`).
// Limit: names and kinds only. A changed signature (a new required parameter, a narrower type) under the same name is not seen here.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const breaksFile = join(root, "tools", "api-breaks.txt");

/** Parses an export list (the format of tools/exports.snapshot.txt) into Map<specifier, Map<name, kind>>. */
export function parseSurface(text) {
  const surface = new Map();
  let current;
  for (const line of text.split("\n")) {
    if (line.startsWith("# ")) surface.set(line.slice(2).trim(), (current = new Map()));
    else if (current && /^(value|type) \S+$/.test(line)) {
      const [kind, name] = line.split(" ");
      current.set(name, kind);
    }
  }
  return surface;
}

/** The breaks from `before` to `after`: [{ specifier, name, what }], where name is "*" for a whole entry point. */
export function breaks(before, after) {
  const found = [];
  for (const [specifier, names] of before) {
    const now = after.get(specifier);
    if (!now) {
      found.push({ specifier, name: "*", what: "the entry point is gone" });
      continue;
    }
    for (const [name, kind] of names) {
      const kindNow = now.get(name);
      if (!kindNow) found.push({ specifier, name, what: `the ${kind} is no longer exported` });
      else if (kind === "value" && kindNow === "type") found.push({ specifier, name, what: "was a value, is now only a type" });
    }
  }
  return found;
}

/** Parses tools/api-breaks.txt: [{ base, specifier, name, reason, line }]. Blank lines and lines starting with # are skipped. */
export function parseAccepted(text) {
  const list = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const [base, specifier, name, ...reason] = line.split(/\s+/);
    list.push({ base, specifier, name, reason: reason.join(" "), line: i + 1 });
  });
  return list;
}

/** Compares and judges: { unlisted, unused, malformed, accepted } against the accepted list for this base. */
export function judge(base, before, after, accepted, extra = []) {
  const found = [...breaks(before, after), ...extra];
  const malformed = accepted.filter((a) => !/^v\d/.test(a.base ?? "") || !a.specifier || !a.name || !a.reason);
  const forBase = accepted.filter((a) => a.base === base && !malformed.includes(a));
  const key = (b) => `${b.specifier} ${b.name}`;
  const listed = new Set(forBase.map(key));
  const happened = new Set(found.map(key));
  return {
    accepted: found.filter((b) => listed.has(key(b))),
    unlisted: found.filter((b) => !listed.has(key(b))),
    unused: forBase.filter((a) => !happened.has(key(a))),
    malformed,
  };
}

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** The last release before the current commit: the nearest v* tag it builds on, skipping a tag on the commit itself. */
export function lastRelease() {
  const onHead = git("tag", "--points-at", "HEAD", "--list", "v*").split("\n").filter(Boolean);
  const from = onHead.length ? "HEAD^" : "HEAD";
  try {
    return git("describe", "--tags", "--abbrev=0", "--match", "v*", from);
  } catch {
    return undefined;
  }
}

if (import.meta.main) {
  const at = process.argv.indexOf("--base");
  const base = at > 0 ? process.argv[at + 1] : lastRelease();
  if (!base) {
    console.error("api: no earlier release tag found (CI needs the tags: fetch-depth 0 and fetch-tags)");
    process.exit(1);
  }
  let shipped;
  try {
    shipped = git("show", `${base}:tools/exports.snapshot.txt`);
  } catch {
    console.error(`api: ${base} has no tools/exports.snapshot.txt, so there is nothing to compare with`);
    process.exit(1);
  }
  // The plugin API (tools/plugin-api.txt) and what a page relies on (tools/stability.txt): a name that was stable must keep its shape. A
  // release from before a list existed has none to compare with, so the comparison starts with the first release that has it.
  const { parseList, stableBreaks } = await import("./plugin-api.mjs");
  const pluginBreaks = [];
  const notCompared = [];
  for (const [file, specifier] of [["tools/plugin-api.txt", "plugin-api"], ["tools/stability.txt", "stability"]]) {
    let shipped;
    try {
      shipped = git("show", `${base}:${file}`);
    } catch {
      notCompared.push(file);
      continue;
    }
    pluginBreaks.push(...stableBreaks(parseList(shipped), parseList(readFileSync(join(root, file), "utf8"))).map((b) => ({ ...b, specifier })));
  }
  const pluginNote = notCompared.length ? `, not compared: ${notCompared.join(", ")} (${base} has no such list)` : "";
  const { collect } = await import("./check-exports.mjs");
  const before = parseSurface(shipped);
  const after = parseSurface(collect().snapshot);
  const accepted = parseAccepted(existsSync(breaksFile) ? readFileSync(breaksFile, "utf8") : "");
  const result = judge(base, before, after, accepted, pluginBreaks);
  const show = (b) => `  ${b.specifier} ${b.name}: ${b.what}`;
  const problems = [];
  if (result.unlisted.length) {
    problems.push(
      `a break since ${base} that is not listed in tools/api-breaks.txt. Put the export back, or accept the break with a line\n` +
        `"${base} <entry point> <name or *> <why>" (and say it in the changelog):\n${result.unlisted.map(show).join("\n")}`,
    );
  }
  if (result.unused.length) problems.push(`listed in tools/api-breaks.txt but not a break since ${base}: remove the line\n${result.unused.map((a) => `  line ${a.line}: ${a.specifier} ${a.name}`).join("\n")}`);
  if (result.malformed.length) problems.push(`lines in tools/api-breaks.txt need "<release tag> <entry point> <name or *> <why>":\n${result.malformed.map((a) => `  line ${a.line}`).join("\n")}`);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  const added = [...after].reduce((n, [s, names]) => n + [...names.keys()].filter((name) => !before.get(s)?.has(name)).length, 0);
  console.log(`api: compatible with ${base} (${added} names added${result.accepted.length ? `, ${result.accepted.length} listed breaks` : ""}${pluginNote})`);
}
