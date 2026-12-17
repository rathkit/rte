// What the fuzzer feeds and what it requires (docs/FUZZING.md). Each target has a generator (grammar-based, so the input is
// mostly the markup the code expects, with the tricks that break sanitizers mixed in) and an oracle: the function under test is
// called and the result checked. A thrown error is a finding, and so is output that breaks a rule:
//   html, paste:  the HTML the editor writes back holds only its own elements, no event handlers, no addresses with a scheme
//                 outside the allowed ones, and no style that loads or runs anything;
//   markdown:     the same, for the document Markdown turns into;
//   svg:          the cleaned picture has no script, handlers, links out, animation or foreign content, and cleaning it again
//                 gives the same text;
//   url:          an address that is let through has no scheme, or an allowed one, however it is disguised.
// Time is checked by the runner (fuzz.mjs), not here.
import { exportHtml } from "../../packages/rte-core/src/export.ts";
import { importBlocks, importHtml } from "../../packages/rte-core/src/import.ts";
import { safeUrl } from "../../packages/rte-core/src/url.ts";
import { defaultPaste } from "../../packages/rte-core/src/paste.ts";
import { CONTENT_PROFILES } from "../../packages/rte-core/src/policy.ts";
import { parseMarkdown } from "../../packages/rte-core/src/markdown/parse.ts";
import { sanitizeSvg } from "../../packages/rte-core/src/svg/svg.ts";

/** mulberry32: a seeded 32-bit generator. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r, n) => Math.floor(r() * n);
const pick = (r, list) => list[int(r, list.length)];

// ---- the oracles ----------------------------------------------------------------------------------------------

const TAGS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "dl", "dt", "dd", "blockquote", "pre", "hr", "br", "table", "tbody",
  "tr", "td", "th", "colgroup", "col", "caption", "details", "summary", "strong", "em", "u", "s", "code", "sup", "sub", "mark", "a", "span", "img", "figure", "figcaption", "section", "input"]);
const LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const INVISIBLE = /[\u0000- \u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;
const decode = (value) => value.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'" })[e]);
const schemeOf = (value) => /^([a-z][a-z0-9+.-]*):/i.exec(value.replace(INVISIBLE, ""))?.[1]?.toLowerCase();

/** The first rule the editor's HTML output breaks, or undefined. */
export function unsafeHtml(html) {
  for (const m of html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9-]*)/g)) if (!TAGS.has(m[1].toLowerCase())) return `an element the editor does not write: <${m[1]}>`;
  if (/<input(?![^>]*type="checkbox")/.test(html)) return "an input that is not a task checkbox";
  for (const m of html.matchAll(/<[a-z][a-z0-9]*((?:\s+[^\s>=]+(?:="[^"]*")?)*)\s*>/gi)) {
    for (const a of m[1].matchAll(/\s+([^\s>=]+)(?:="([^"]*)")?/g)) {
      const name = a[1].toLowerCase();
      const value = decode(a[2] ?? "");
      if (name.startsWith("on")) return `an event handler attribute: ${name}`;
      if (name === "href") {
        const scheme = schemeOf(value);
        if (scheme && !LINK_SCHEMES.has(scheme)) return `a link with the scheme ${scheme}:`;
      }
      if (name === "src") {
        const scheme = schemeOf(value);
        if (scheme && scheme !== "http" && scheme !== "https" && !/^data:image\/(png|jpeg|gif|webp|avif|bmp|svg\+xml)[;,]/i.test(value)) return `an image with the scheme ${scheme}:`;
      }
      if (name === "style" && /url\s*\(|expression|javascript|behavior|@import|\\/i.test(value)) return `a style that can load or run something: ${value.slice(0, 80)}`;
    }
  }
  return undefined;
}

/** The first rule a cleaned SVG breaks, or undefined. */
export function unsafeSvg(svg) {
  // Only what is inside tags counts: the cleaner writes text with < and & escaped, so a tag in the output is a real one.
  for (const m of svg.matchAll(/<([a-zA-Z][\w:-]*)((?:\s+[^\s>=]+="[^"]*")*)\s*\/?>/g)) {
    if (/^(script|foreignObject|iframe|animate|set|animateTransform|animateMotion|handler|listener|a|image|feImage|style)$/i.test(m[1])) return `an element that can run, move or link out: <${m[1]}>`;
    for (const a of m[2].matchAll(/\s+([^\s>=]+)="([^"]*)"/g)) {
      const name = a[1].toLowerCase();
      const value = decode(a[2]);
      if (name.startsWith("on")) return `an event handler attribute: ${name}`;
      if ((name === "href" || name === "xlink:href") && !value.startsWith("#")) return `a link that is not inside the picture: ${value.slice(0, 60)}`;
      for (const u of value.matchAll(/url\s*\(([^)]*)/gi)) if (!u[1].replace(/['"\s]/g, "").startsWith("#")) return `a url() that is not inside the picture: ${value.slice(0, 60)}`;
      if (/javascript:|vbscript:|data:/i.test(value.replace(INVISIBLE, ""))) return `a script or data address: ${value.slice(0, 60)}`;
    }
  }
  if (/<!ENTITY|<!DOCTYPE/i.test(svg)) return "a document type";
  return undefined;
}

export const targets = {
  html: {
    run(input) {
      for (const profile of Object.keys(CONTENT_PROFILES)) {
        const p = CONTENT_PROFILES[profile];
        const out = exportHtml(importHtml(input, { linkSchemes: p.linkSchemes, styles: p.styles, maxDepth: p.maxDepth, onError: (e) => { throw e; } }));
        const bad = unsafeHtml(out);
        if (bad) return `${profile}: ${bad}`;
      }
      return undefined;
    },
    generate: (r) => html(r, 0),
  },
  paste: {
    run(input) {
      const out = exportHtml({ blocks: [...defaultPaste({ html: input, text: input })] });
      return unsafeHtml(out) ?? unsafeHtml(exportHtml({ blocks: importBlocks(input, { styles: "semantic" }) }));
    },
    generate: (r) => html(r, 0),
  },
  markdown: {
    run(input) {
      return unsafeHtml(exportHtml({ blocks: parseMarkdown(input) }));
    },
    generate: (r) => markdown(r),
  },
  svg: {
    run(input) {
      const once = sanitizeSvg(input);
      if (once === undefined) return undefined;
      const bad = unsafeSvg(once);
      if (bad) return bad;
      const twice = sanitizeSvg(once);
      if (twice !== once) return "cleaning the cleaned picture again changes it";
      return undefined;
    },
    generate: (r) => svg(r),
  },
  url: {
    run(input) {
      const out = safeUrl(input, LINK_SCHEMES);
      if (out === undefined) return undefined;
      const scheme = schemeOf(decode(out));
      if (scheme && !LINK_SCHEMES.has(scheme)) return `let through with the scheme ${scheme}:`;
      return undefined;
    },
    generate: (r) => url(r),
  },
};

// ---- the generators -------------------------------------------------------------------------------------------

const WORDS = ["a", "bc", " ", "  ", "\n", "\t", "&amp;", "&lt;", "&#106;", "&#x3c;", "&nbsp;", "\u00a0", "é", "😀", "\u200b", "<", ">", "&", '"', "'", "x".repeat(40)];
const words = (r) => Array.from({ length: 1 + int(r, 4) }, () => pick(r, WORDS)).join("");
const BAD_URLS = ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "java&#x09;script:x", "&#106;avascript:x", "javascript&colon;x",
  " javascript:x", "\u0000javascript:x", "vbscript:x", "data:text/html,<script>x</script>", "data:image/svg+xml,<svg onload=x>", "file:///etc/passwd",
  "\\\\server\\share", "//evil.example/", "https://example.com/a?b=1&c=2", "mailto:a@example.com", "#top", "/relative", "x:y", "ja\u200bvascript:x",
  "data:image/png;base64,iVBORw0KGgo=", "https://example.com/\" onerror=\"x", "jav&#97;script:x", "%6A%61vascript:x", "javascript\u2028:x", "\u2006javascript:x", "\u3000javascript:x", "\u00a0data:text/html,x", "\ufeffvbscript:x"];
export const url = (r) => (r() < 0.7 ? pick(r, BAD_URLS) : `${pick(r, BAD_URLS)}${words(r)}${pick(r, BAD_URLS)}`);

const TAG_LIST = ["p", "div", "span", "b", "strong", "i", "em", "u", "s", "a", "img", "ul", "ol", "li", "table", "tr", "td", "th", "tbody", "thead",
  "blockquote", "pre", "code", "h1", "h3", "br", "hr", "sup", "sub", "dl", "dt", "dd", "font", "section", "figure", "figcaption", "script", "style",
  "iframe", "object", "embed", "svg", "math", "template", "noscript", "title", "textarea", "select", "form", "input", "button", "base", "meta", "link",
  "xmp", "plaintext", "noembed", "o:p", "w:sdt", "mark", "x-custom"];
const ATTRS = ["href", "src", "style", "class", "id", "onclick", "onerror", "onload", "colspan", "rowspan", "start", "type", "dir", "align", "width",
  "height", "data-note", "role", "aria-level", "srcset", "formaction", "xlink:href", "background", "lang", "checked", "data-caption", "contenteditable"];
const STYLES = ["color: red", "background: url(javascript:x)", "font-weight: bold", "width: expression(alert(1))", "text-align: center", "margin-left: 4em",
  "list-style-type: lower-roman", "background-image: url(http://x/)", "color: rgb(1,2,3)", "behavior: url(x.htc)", "font-style: italic", "\\62 ackground: url(x)",
  "mso-list: l0 level1", "border: 1px solid #000", "display:none", "font-size: 99999px"];
function attr(r) {
  const name = pick(r, ATTRS);
  const value = name === "href" || name === "src" || name === "xlink:href" || name === "background" || name === "formaction" ? url(r) : name === "style" ? pick(r, STYLES) : pick(r, ["1", "0", "-1", "999999", "rtl", "x", "", "heading", "doc-noteref", "n1", words(r)]);
  const quote = pick(r, ['"', "'", ""]);
  return ` ${name}=${quote}${value.replaceAll(quote || " ", "")}${quote}`;
}
export function html(r, depth) {
  const parts = [];
  for (let i = 0, n = 1 + int(r, 4); i < n; i++) {
    const k = int(r, 10);
    if (k < 3 || depth > 6) parts.push(words(r));
    else if (k === 3) parts.push(pick(r, ["<!-- x -->", "<!--", "<![CDATA[x]]>", "<!DOCTYPE html>", "<?xml x?>", "</p>", "</td>", "<", "<<a", "</ >", "<a href=x"]));
    else {
      const tag = pick(r, TAG_LIST);
      const attrs = Array.from({ length: int(r, 3) }, () => attr(r)).join("");
      parts.push(r() < 0.1 ? `<${tag}${attrs}>` : `<${tag}${attrs}>${html(r, depth + 1)}</${r() < 0.9 ? tag : pick(r, TAG_LIST)}>`);
    }
  }
  return parts.join("");
}

const MD_LINES = ["# h", "## h ##", "- a", "* b", "1. c", "10) d", "> q", ">> qq", "```", "```js", "~~~", "    code", "---", "***", "| a | b |", "|---|:-:|",
  "- [ ] task", "- [x] done", "[^1]: note", "[r]: javascript:alert(1)", "[r]: <http://x>", "", "  ", "\t- x", "<div>", "<script>alert(1)</script>", "Setext", "===",
  "<!-- c -->", "\\", "&copy;", "&#0;"];
const MD_INLINE = ["*a*", "**b**", "_c_", "__d__", "~~e~~", "`f`", "``g`h``", "[l](http://x)", "[l](javascript:alert(1))", "[l](<javascript:x>)", "[l](java\nscript:x)",
  "![i](javascript:x)", "![i](data:image/svg+xml,<svg onload=x>)", "<http://x>", "<javascript:x>", "https://example.com", "www.example.com", "[r]", "[^1]", "<b>x</b>",
  "<img src=x onerror=y>", "<a href=\"javascript:x\">a</a>", "\\*", "&amp;", "&#x6a;avascript:x", "[a\n](b)", "*", "**", "[", "](", "\\[x](y)"];
export function markdown(r) {
  return Array.from({ length: 1 + int(r, 8) }, () => (r() < 0.5 ? `${pick(r, MD_LINES)} ${Array.from({ length: int(r, 4) }, () => pick(r, MD_INLINE)).join(pick(r, [" ", ""]))}` : pick(r, MD_LINES))).join("\n");
}

const SVG_TAGS = ["g", "path", "rect", "circle", "text", "tspan", "defs", "linearGradient", "stop", "use", "image", "a", "script", "foreignObject", "style", "animate",
  "set", "clipPath", "mask", "filter", "feGaussianBlur", "feImage", "symbol", "title", "desc", "switch", "iframe", "svg"];
const SVG_ATTRS = ['d="M0 0L10 10"', 'fill="red"', 'fill="url(#g)"', 'fill="url(http://x/#g)"', 'href="#g"', 'href="http://x"', 'xlink:href="javascript:x"', 'onload="x"',
  'style="fill:url(javascript:x)"', 'style="fill:red"', 'id="g"', 'x="1"', 'width="10"', 'transform="scale(2)"', 'attributeName="href"', 'to="javascript:x"',
  'xmlns="http://www.w3.org/2000/svg"', 'xmlns:xlink="http://www.w3.org/1999/xlink"', 'viewBox="0 0 10 10"', 'filter="url(#f)"', 'requiredExtensions="x"'];
function svgNode(r, depth) {
  if (depth > 5 || r() < 0.2) return pick(r, ["", "text", "&amp;", "<![CDATA[<script>x</script>]]>", "<!-- c -->", "<!ENTITY x 'y'>", "&x;", "<?xml version=\"1.0\"?>"]);
  const tag = pick(r, SVG_TAGS);
  const attrs = Array.from({ length: int(r, 4) }, () => ` ${pick(r, SVG_ATTRS)}`).join("");
  return `<${tag}${attrs}>${Array.from({ length: int(r, 3) }, () => svgNode(r, depth + 1)).join("")}</${tag}>`;
}
export function svg(r) {
  const head = pick(r, ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">', "<svg>", '<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg">']);
  return `${head}${Array.from({ length: 1 + int(r, 4) }, () => svgNode(r, 0)).join("")}</svg>`;
}

/** Changes an input a little: the mutations a coverage-blind fuzzer relies on to leave the grammar. */
export function mutate(r, input, target) {
  let s = input;
  for (let i = 0, n = 1 + int(r, 4); i < n; i++) {
    const at = int(r, s.length + 1);
    const k = int(r, 7);
    if (k === 0) s = s.slice(0, at) + s.slice(at + 1 + int(r, 8));
    else if (k === 1) s = s.slice(0, at) + String.fromCharCode(int(r, 0x3000)) + s.slice(at);
    else if (k === 2) { const from = int(r, s.length + 1); s = s.slice(0, at) + s.slice(from, from + int(r, 40)) + s.slice(at); }
    else if (k === 3) s = s.slice(0, at) + targets[target].generate(r) + s.slice(at);
    else if (k === 4) s = s.slice(0, at) + pick(r, ["<", ">", "\"", "'", "&", ";", "\n", "\u0000", ":", "/", "\\", "=", "#", "]", "-->"]) + s.slice(at);
    else if (k === 5) { const piece = s.slice(at, at + int(r, 30)); s = s.slice(0, at) + piece.repeat(2 + int(r, 6)) + s.slice(at); }
    else s = s.toUpperCase() === s ? s.toLowerCase() : s.slice(0, at) + s.slice(at).toUpperCase();
  }
  return s.length > 20_000 ? s.slice(0, 20_000) : s;
}
