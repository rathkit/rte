// What the README files say about the packages, checked so that it cannot go stale: used by check-packages.mjs and tested on its own.
const REPOSITORY_LINK = /github\.com\/rathkit\/rte\/(?:blob|tree)\/([^/\s)"'<>`#?]+)((?:\/[^\s)"'<>`#?]*)?)/g;

/** Links into this repository that do not name the tag of `version`, or name a file `exists` says is not there. */
export function linkProblems(readme, version, exists) {
  const problems = [];
  for (const [link, ref, rest] of readme.matchAll(REPOSITORY_LINK)) {
    const path = rest.replace(/^\//, "");
    if (ref !== `v${version}`) problems.push(`${link} must point at v${version}, not ${ref}`);
    else if (path && !exists(path)) problems.push(`${link} points at a file that is not there`);
  }
  return problems;
}

const STATUS_LINES = [
  ["the status line", /\*\*Status: beta\.\*\* `([^`]+)`/],
  ["the line saying what is on npm", /on npm at `([^`]+)` under `next`/],
];

/** The main README names the published version twice; each place must name `version`. */
export function rootVersionProblems(readme, version) {
  return STATUS_LINES.flatMap(([what, pattern]) => {
    const found = pattern.exec(readme)?.[1];
    if (found === version) return [];
    return [found ? `${what} says ${found}, the packages are ${version}` : `${what} is missing`];
  });
}

// The languages the checks know what to do with. Another spelling (`javascript`) would be skipped without a word, so it fails.
const LANGUAGES = new Set(["", "js", "jsx", "ts", "html", "vue", "svelte", "sh", "json", "css"]);

/**
 * The fenced code blocks of a README. Only a plain fence at the start of a line is read; any other kind (indented, tildes, more
 * backticks, text after the language) fails, as does a fence left open, because what follows would otherwise go unchecked.
 */
export function codeBlocks(readme) {
  const blocks = [];
  let open;
  for (const line of readme.split("\n")) {
    const fence = /^```(\w*)\s*$/.exec(line);
    if (open && fence && fence[1] === "") { blocks.push({ lang: open.lang, code: open.lines.join("\n") }); open = undefined; }
    else if (open) open.lines.push(line);
    else if (fence) {
      if (!LANGUAGES.has(fence[1])) throw new Error(`a code block says ${fence[1]}, which the checks do not read`);
      open = { lang: fence[1], lines: [] };
    } else if (/^\s*(?:`{3,}|~{3,})/.test(line)) throw new Error(`a code fence the checks do not read: ${line.trim()}`);
  }
  if (open) throw new Error(`a ${open.lang || "plain"} code block is not closed`);
  return blocks;
}

const IMPORT = /^[ \t]*(import\s+(?:[^'";]*?\sfrom\s+)?["']([^"']+)["'];?)/gm;
const imports = (code) => [...code.matchAll(IMPORT)].map(([, statement, from]) => ({ statement, from }));
const ours = (from) => from.startsWith("@rathkit/");

/** Each statement in the blocks that imports from our packages, except stylesheets. */
export function importsOf(blocks) {
  return blocks.flatMap(({ code }) => imports(code).filter((i) => ours(i.from) && !i.from.endsWith(".css")).map((i) => i.statement));
}

/** The examples that can be type-checked whole: JavaScript blocks and a page's module scripts, which import only our packages or Node's. */
export function plainSources(blocks) {
  return blocks
    .flatMap(({ lang, code }) => {
      if (lang === "js") return [code];
      if (lang === "html") return [...code.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      return [];
    })
    .filter((code) => imports(code).every((i) => ours(i.from) || i.from.startsWith("node:")))
    .map((code) => code.replace(/^[ \t]*import\s+["'][^"']+\.css["'];?\n?/gm, ""));
}

const PASSED_AS_COMMAND = /(?:commands\.(?:run|state|subscribe)\(|\b(?:useCommand|command|commandState)\([^,()]*,)\s*(["'`])([^"'`\n]+)\1/g;
const QUOTED_NAME = /(["'`])([a-z]+\.[a-zA-Z]+)\1/g;
const FILE_NAME = /\.(css|json|md)$/;
// Written like a command name but members of an object, as the READMEs use them. A new one is added here on purpose.
const MEMBERS = new Set(["bold.active", "commands.run", "commands.state", "commands.subscribe", "document.body", "editor.setHtml", "style.theme", "toolbar.items"]);

/**
 * Command names a README mentions that are not in `names`: what is passed where a command is expected, and any other quoted
 * `space.name` that is not a file or a known member. Names are strings, so the compiler does not catch a wrong one.
 */
export function unknownCommands(readme, names) {
  const passed = [...readme.matchAll(PASSED_AS_COMMAND)].map((m) => m[2]);
  const quoted = [...readme.matchAll(QUOTED_NAME)].map((m) => m[2]).filter((name) => !FILE_NAME.test(name) && !MEMBERS.has(name));
  return [...new Set([...passed, ...quoted])].filter((name) => !names.has(name));
}
