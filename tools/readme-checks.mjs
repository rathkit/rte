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

const INSTALL_COMMAND = /\b(?:npm (?:install|i)|pnpm (?:add|install)|yarn add)\b[^`\n]*/g;
const INSTALL_ITEM = /^- Install `@rathkit\/.*$/gm;
const NAMED = /(@rathkit\/[a-z0-9-]+)(@next\b|\/[\w./-]+)?/g;

/**
 * What a README says to install. `peers` maps every package here to the ones it needs beside it, and `own` is the README's package
 * (none for the main README). Every package named must be one of them. An install command, and a list item starting "Install", must
 * ask for the `next` tag and name everything the packages in it need, since our peer dependencies are optional and npm adds none.
 */
export function installProblems(readme, own, peers) {
  const problems = [...new Set([...readme.matchAll(NAMED)].map((m) => m[1]))].filter((name) => !peers.has(name)).map((name) => `there is no package ${name}`);
  const named = (line) => [...line.matchAll(NAMED)];
  const commands = (readme.match(INSTALL_COMMAND) ?? []).filter((line) => named(line).length > 0);
  if (own && !commands.some((line) => named(line).some((m) => m[1] === own))) problems.push(`the install line does not name ${own}`);
  // In a list item a name followed by a path is something to import; in a command it is a mistake.
  const items = (readme.match(INSTALL_ITEM) ?? []).map((line) => [line, named(line).filter((m) => !m[2]?.startsWith("/"))]);
  for (const [line, mentions] of [...commands.map((line) => [line, named(line)]), ...items]) {
    const names = new Set();
    for (const [, name, suffix] of mentions) {
      names.add(name);
      if (suffix !== "@next") problems.push(`"${line}" must install ${name}@next`);
    }
    // A set grows while it is walked, so this reaches the peers of the peers.
    const needed = new Set(names);
    for (const name of needed) for (const peer of peers.get(name) ?? []) needed.add(peer);
    for (const name of needed) if (!names.has(name)) problems.push(`"${line}" leaves out ${name}`);
  }
  return problems;
}
