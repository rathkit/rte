// Keeps the stylesheets from making the browser restyle a whole document for one keystroke. A rule that looks at a block's
// neighbors (the `+` and `~` combinators, or an :nth-* test) makes Chromium recheck every sibling when one changes, and a
// document is one long run of siblings: one such rule cost 145 ms per keystroke at 10,000 paragraphs (docs/MEASUREMENTS.md).
// So no rule in the stylesheets of the packages may use one where it can reach the writing area's blocks. A rule that
// belongs to a part of the interface outside the writing area (a part anchored on another data-rte-part) is not checked.
//   node tools/check-style-selectors.mjs
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const CONTENT = '[data-rte-part="content"]';

// The comma-separated selectors of a rule's prelude, splitting only at the top level (not inside :is( ) or [ ]).
function splitSelectors(prelude) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      parts.push(prelude.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(prelude.slice(start).trim());
  return parts.filter(Boolean);
}

// The rules of a stylesheet as selector lists, nested at-rules included; comments and declaration blocks are left out.
export function selectorsOf(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  let prelude = "";
  const stack = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      const end = text.indexOf(c, i + 1);
      prelude += text.slice(i, end + 1);
      i = end;
    } else if (c === "{") {
      const head = prelude.trim();
      const isAt = head.startsWith("@");
      stack.push(isAt);
      if (!isAt && !stack.slice(0, -1).includes(false)) out.push(...splitSelectors(head));
      prelude = "";
    } else if (c === "}") {
      stack.pop();
      prelude = "";
    } else if (c === ";") prelude = "";
    else prelude += c;
  }
  return out;
}

// What a selector says about neighbors: a `+` or `~` combinator or an :nth-* test, outside quotes and brackets.
function looksAtNeighbors(selector) {
  const bare = selector.replace(/"[^"]*"|'[^']*'/g, "").replace(/\[[^\]]*\]/g, "");
  return /[+~]/.test(bare) || /:nth-/.test(bare);
}

// The part of a selector after the writing area's own compound (its :has( ), :focus-within and so on are about the area, not its blocks).
function belowContent(selector) {
  const at = selector.lastIndexOf(CONTENT);
  if (at < 0) return undefined;
  let depth = 0;
  for (let i = at + CONTENT.length; i < selector.length; i++) {
    const c = selector[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (depth === 0 && /[\s>+~]/.test(c)) return selector.slice(i);
  }
  return "";
}

export function problems(css, file = "css") {
  const found = [];
  for (const selector of selectorsOf(css)) {
    const below = belowContent(selector);
    // Under the writing area: what follows it. Anchored on another part of the interface: not about blocks. Not anchored at all: could match anything.
    const scope = below ?? (/\[data-rte-part=/.test(selector) ? "" : selector);
    if (looksAtNeighbors(scope)) found.push(`${file}: "${selector}" looks at a block's neighbors (+, ~ or :nth-*); the browser restyles every sibling when one changes. Use :not(:first-child) or a margin on the block instead.`);
  }
  return found;
}

const cssFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const path = join(dir, e.name);
  if (e.isDirectory()) return e.name === "node_modules" ? [] : cssFiles(path);
  return e.name.endsWith(".css") ? [path] : [];
});

export function checkAll(root = "packages") {
  const files = readdirSync(root).flatMap((pkg) => {
    try { return cssFiles(join(root, pkg, "css")); } catch { return []; }
  });
  return { files, problems: files.flatMap((f) => problems(readFileSync(f, "utf8"), relative(".", f))) };
}

if (import.meta.main) {
  const { files, problems: found } = checkAll();
  for (const p of found) console.error(`style: ${p}`);
  console.log(`style: ${files.length} stylesheets, ${found.length} selectors that look at neighbors`);
  process.exit(found.length ? 1 : 0);
}
