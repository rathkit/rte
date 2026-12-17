// A small tokenizer for a few languages, for highlighting code blocks. It is one regular expression per language, so it is quick
// and small, and it is not a parser: it colors what a reader scans for (comments, strings, numbers, keywords, tags), and it can be
// wrong at the edges (a regular expression literal in JavaScript is not recognized, for one). A host that wants more passes its own
// highlighter to `codeBlocks({ highlight })` instead; this file is then not loaded.

/** A stretch of a code block's text to style: `from` and `to` are offsets in the text, `kind` names the style (`keyword`, `string`). */
export interface CodeToken {
  readonly from: number;
  readonly to: number;
  readonly kind: string;
}

/**
 * Gives the tokens of a code block's text in a language, in order and not overlapping, or none for a language it does not know. Must
 * be quick (it runs after each change to a code block) and must not throw; a throw is caught and the block is shown plain.
 */
export type Highlighter = (text: string, lang: string) => readonly CodeToken[];

const words = (list: string): string => `\\b(?:${list.split(" ").join("|")})\\b`;
const NUMBER = "\\b(?:0[xXoObB][\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?n?)\\b";
const QUOTED = `"(?:\\\\.|[^"\\\\\\n])*"?|'(?:\\\\.|[^'\\\\\\n])*'?`;

// Each grammar is a list of [kind, pattern]; an empty kind matches and is not styled (a name, so a keyword inside it does not count).
type Grammar = readonly (readonly [string, string])[];
// The grammars are built on first use, so importing this file runs no code and a bundler can drop it with the rest when nothing calls it.
interface Grammars { readonly html: Grammar; readonly inTag: Grammar; readonly byName: Readonly<Record<string, Grammar>> }
let built: Grammars | undefined;
function grammars(): Grammars {
  if (built) return built;
  const JS: Grammar = [
    ["comment", "\\/\\/.*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)"],
    ["string", `${QUOTED}|\`(?:\\\\[\\s\\S]|[^\`\\\\])*\`?`],
    ["literal", words("true false null undefined NaN Infinity this super")],
    ["keyword", words("abstract as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from function get if implements import in instanceof interface keyof let new of private protected public readonly return satisfies set static switch throw try type typeof var void while with yield")],
    ["number", NUMBER],
    ["", "[A-Za-z_$][\\w$]*"],
  ];
  const PYTHON: Grammar = [
    ["comment", "#.*"],
    ["string", `[rbufRBUF]{0,2}(?:"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$)|${QUOTED})`],
    ["literal", words("True False None self")],
    ["keyword", words("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case")],
    ["number", NUMBER],
    ["", "[A-Za-z_]\\w*"],
  ];
  const CSS: Grammar = [
    ["comment", "\\/\\*[\\s\\S]*?(?:\\*\\/|$)"],
    ["string", QUOTED],
    ["keyword", "@[\\w-]+|!important\\b"],
    ["attribute", "[\\w-]+(?=\\s*:(?!:))"],
    ["number", "#[\\da-fA-F]{3,8}\\b|-?\\b\\d+(?:\\.\\d+)?(?:[a-zA-Z]+|%)?"],
  ];
  const JSON_: Grammar = [
    ["attribute", `"(?:\\\\.|[^"\\\\\\n])*"(?=\\s*:)`],
    ["string", QUOTED],
    ["literal", words("true false null")],
    ["number", "-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b"],
  ];
  const SHELL: Grammar = [
    ["comment", "(?<=^|\\s)#.*"],
    ["string", QUOTED],
    ["literal", "\\$\\{[^}\\n]*\\}?|\\$[\\w@#?$!*-]"],
    ["keyword", words("if then else elif fi for while until do done case esac in function return local export readonly select")],
    ["", "[\\w.-]+"],
  ];
  const HTML: Grammar = [
    ["comment", "<!--[\\s\\S]*?(?:-->|$)"],
    ["tag", "<\\/?[A-Za-z][\\w:.-]*|\\/?>"],
    ["literal", "&#?\\w+;"],
  ];
  // Inside a tag of HTML: names of attributes and their values.
  const IN_TAG: Grammar = [["attribute", "[^\\s\"'<>/=]+"], ["string", `"[^"]*"?|'[^']*'?`]];

  const GRAMMARS: Readonly<Record<string, Grammar>> = {
    js: JS, javascript: JS, jsx: JS, mjs: JS, cjs: JS, ts: JS, typescript: JS, tsx: JS,
    python: PYTHON, py: PYTHON, css: CSS, scss: CSS, json: JSON_, sh: SHELL, bash: SHELL, shell: SHELL, zsh: SHELL,
    html: HTML, xml: HTML, svg: HTML,
  };
  return (built = { html: HTML, inTag: IN_TAG, byName: GRAMMARS });
}

const compiled = new Map<Grammar, RegExp>();
function scan(grammar: Grammar, text: string, offset: number, out: CodeToken[]): void {
  let re = compiled.get(grammar);
  if (!re) compiled.set(grammar, (re = new RegExp(grammar.map(([, p]) => `(${p})`).join("|"), "g")));
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[0] === "") { re.lastIndex++; continue; }
    const kind = grammar[m.slice(1).findIndex((g) => g !== undefined)]?.[0];
    const from = offset + m.index;
    if (grammar === grammars().html && kind === "tag" && m[0][0] === "<") {
      // The attributes of a tag run up to its closing `>`: they are scanned on their own, and the `>` is found by the next match.
      out.push({ from, to: from + m[0].length, kind });
      const end = text.slice(re.lastIndex).search(/\/?>|<|$/);
      scan(grammars().inTag, text.slice(re.lastIndex, re.lastIndex + end), offset + re.lastIndex, out);
      re.lastIndex += end;
    } else if (kind) out.push({ from, to: from + m[0].length, kind });
  }
}

/**
 * The built-in highlighter: JavaScript and TypeScript (`js`, `ts` and the like), `python`, `css`, `json`, `html` and `xml`, and shell
 * (`sh`, `bash`). Kinds are `comment`, `string`, `number`, `keyword`, `literal`, `tag` and `attribute`. Other languages get no tokens.
 */
export const tokenize: Highlighter = (text, lang) => {
  const grammar = grammars().byName[lang];
  const out: CodeToken[] = [];
  if (grammar) scan(grammar, text, 0, out);
  return out;
};

const ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (s: string): string => s.replace(/[&<>"]/g, (c) => ESCAPES[c] as string);

/** Whether a kind can be a class or highlight name: lower case letters, digits and dashes. Other kinds are not styled. */
export const KIND = /^[a-z][a-z0-9-]{0,31}$/;

/**
 * A code block's text as HTML with each token in `<span class="rte-code-KIND">`, for showing saved content highlighted outside the
 * editor (the editor's own HTML never has these spans). Text is escaped; tokens out of order, overlapping or of an unusable kind are
 * left plain.
 */
export function highlightHtml(text: string, lang: string, highlight: Highlighter = tokenize): string {
  let out = "";
  let at = 0;
  for (const t of highlight(text, lang)) {
    if (t.from < at || t.to <= t.from || t.to > text.length || !KIND.test(t.kind)) continue;
    out += `${escape(text.slice(at, t.from))}<span class="rte-code-${t.kind}">${escape(text.slice(t.from, t.to))}</span>`;
    at = t.to;
  }
  return out + escape(text.slice(at));
}
