// A page that uses the Toast UI Editor can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page gives the constructor, and the instance
// answers the editor's methods (`getMarkdown`, `setMarkdown`, `getHTML`, `setHTML`, `exec`, `focus`) and events. This editor is always in its visual mode; the markdown the methods read and write is
// converted for the usual blocks and inline formats (headings, paragraphs, bold, italic, strikethrough, code, links, images, quotes, lists, rules and code blocks). Every option, method, event
// and hook the Toast UI Editor documentation pages read list has a row, with what it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/compat-core";
import { documented } from "./documented.ts";

/** HTML for markdown of the usual blocks: headings, paragraphs, quotes, one-level lists, rules and fenced code. */
export function htmlFromMarkdown(markdown: string): string {
  const out: string[] = [];
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    let m: RegExpExecArray | null;
    if (/^\s*$/.test(line)) continue;
    if ((m = /^```/.exec(line))) {
      const code: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i] ?? ""); i++) code.push(lines[i] ?? "");
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
    } else if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) out.push(`<h${m[1]!.length}>${inline(m[2]!)}</h${m[1]!.length}>`);
    else if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) out.push("<hr>");
    else if ((m = /^>\s?(.*)$/.exec(line))) {
      const quote = [m[1]!];
      while (/^>\s?/.test(lines[i + 1] ?? "")) quote.push((lines[++i] ?? "").replace(/^>\s?/, ""));
      out.push(`<blockquote><p>${inline(quote.join(" "))}</p></blockquote>`);
    } else if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      for (; i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i] ?? ""); i++) items.push(`<li>${inline((lines[i] ?? "").replace(/^\s*([-*+]|\d+\.)\s+/, ""))}</li>`);
      i--;
      out.push(`<${ordered ? "ol" : "ul"}>${items.join("")}</${ordered ? "ol" : "ul"}>`);
    } else {
      const para = [line];
      while (i + 1 < lines.length && !/^\s*$/.test(lines[i + 1] ?? "") && !/^(#{1,6}\s|>|```|\s*([-*+]|\d+\.)\s)/.test(lines[i + 1] ?? "")) para.push(lines[++i] ?? "");
      out.push(`<p>${inline(para.join(" "))}</p>`);
    }
  }
  return out.join("");
}

/** Markdown for the editor's HTML: headings, paragraphs, quotes, one-level lists, rules and code blocks. */
export function markdownFromHtml(html: string): string {
  const out: string[] = [];
  const re = /<(p|h[1-6]|blockquote|pre|ul|ol)(?:\s[^>]*)?>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const tag = (m[1] ?? "").toLowerCase();
    const body = m[2] ?? "";
    if (!tag) out.push("---");
    else if (tag === "p") out.push(inlineMd(body));
    else if (tag[0] === "h") out.push(`${"#".repeat(Number(tag[1]))} ${inlineMd(body)}`);
    else if (tag === "blockquote") out.push(inlineMd(body.replace(/<\/p>\s*<p>/gi, "\n")).split("\n").map((l) => `> ${l}`).join("\n"));
    else if (tag === "pre") out.push(`\`\`\`\n${unesc(body.replace(/<[^<>]*>/g, ""))}\n\`\`\``);
    else out.push([...body.matchAll(/<li(?:\s[^>]*)?>([\s\S]*?)<\/li>/gi)].map((li, n) => `${tag === "ol" ? `${n + 1}.` : "*"} ${inlineMd(li[1] ?? "")}`).join("\n"));
  }
  return out.join("\n\n");
}

const esc = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Inline markdown to HTML: code, images, links, bold, italic and strikethrough. */
function inline(text: string): string {
  return esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, src: string) => `<img src="${src.replace(/"/g, "&quot;")}" alt="${alt}">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => `<a href="${href.replace(/"/g, "&quot;")}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/_([^_]+)_/g, "<em>$1</em>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>");
}

const unesc = (text: string): string => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Inline HTML to markdown. */
function inlineMd(html: string): string {
  let text = html;
  for (let before = ""; before !== text; ) {
    before = text;
    text = text
      .replace(/<(strong|b)(?:\s[^>]*)?>([^<]*)<\/\1>/gi, "**$2**").replace(/<(em|i)(?:\s[^>]*)?>([^<]*)<\/\1>/gi, "*$2*").replace(/<(s|del|strike)(?:\s[^>]*)?>([^<]*)<\/\1>/gi, "~~$2~~")
      .replace(/<code(?:\s[^>]*)?>([^<]*)<\/code>/gi, "`$1`").replace(/<a\s[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi, "[$2]($1)")
      .replace(/<img\s[^>]*>/gi, (tag) => `![${/alt="([^"]*)"/.exec(tag)?.[1] ?? ""}](${/src="([^"]*)"/.exec(tag)?.[1] ?? ""})`);
  }
  for (let before = ""; before !== text; ) { before = text; text = text.replace(/<[^<>]*>/g, ""); }
  return unesc(text.replace(/<|>/g, ""));
}


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    heading: "block", bold: "bold", italic: "italic", strike: "strike", hr: "rule", quote: "quote", ul: "list-bulleted", ol: "list-numbered", task: "list-check", indent: "indent", outdent: "outdent",
    table: "table", image: "image", link: "link", code: null, codeblock: null, scrollSync: null,
  };

  /** The layout of a toolbar given as groups of item names (the items can also be objects, which are left out). */
  function layoutOf(items: unknown): string | undefined {
    if (!Array.isArray(items)) return undefined;
    return layoutFrom(items.map((g) => (Array.isArray(g) ? g.filter((n): n is string => typeof n === "string") : [])), BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["initialValue", "mapped", "The starting content, from markdown of the usual blocks and inline formats.", (v, p) => { p.html = htmlFromMarkdown(String(v)); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["autofocus", "mapped", "Focuses the editor once it is built (the default in Toast UI is true; here only an explicit true does).", (v, p) => { p.autofocus = v === true; }],
    ["toolbarItems", "approximated", "The items become our toolbar layout, group by group; items with no counterpart (code, code block, scroll sync, custom objects) are left out.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; }],
    ["events", "mapped", "Each handler is registered as a listener on the instance (see the events below for which are sent).", (v, p) => {
      if (v && typeof v === "object") for (const [k, fn] of Object.entries(v)) if (typeof fn === "function") (p.on[k] ??= []).push(fn as never);
    }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(plugins|customHTMLRenderer|customMarkdownRenderer|customHTMLSanitizer|widgetRules|hooks)$/, "refused", "Written against Toast UI's own renderers, plugins and widgets. Add behavior with a plugin of this editor and set what the content keeps through the content policy."],
      [/^(height|minHeight|previewStyle|previewHighlight|initialEditType|hideModeSwitch)$/, "ignored", "There is one visual mode and no preview: set the size with CSS on the host."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const run = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };

  const COMMANDS: Record<string, (s: Surface, payload: any) => void> = {
    bold: run("format.bold"), italic: run("format.italic"), strike: run("format.strike"), code: run("format.code"), hr: run("block.rule"), blockQuote: run("block.quote"), codeBlock: run("block.code"),
    bulletList: run("list.bulleted"), orderedList: run("list.numbered"), taskList: run("list.checklist"), indent: run("block.indent"), outdent: run("block.outdent"),
    heading: (s, p: { level?: number }) => { s.run("block.heading", p?.level ?? 1); },
    addLink: (s, p: { linkUrl: string }) => { s.run("link.set", { href: p.linkUrl, newTab: false }); },
    addImage: (s, p: { imageUrl: string; altText?: string }) => { s.run("image.insert", { src: p.imageUrl, alt: p.altText ?? "" }); },
  };

  const explicitMethods: MethodEntry[] = [
    ["getMarkdown", "approximated", "The document as markdown, for the usual blocks and inline formats.", (s) => markdownFromHtml(s.html())],
    ["getHTML", "mapped", "The document as HTML.", (s) => s.html()],
    ["setMarkdown", "approximated", "Replaces the document from markdown of the usual blocks and inline formats; the history starts again.", (s, markdown: string) => { s.setHtml(htmlFromMarkdown(String(markdown))); }],
    ["setHTML", "mapped", "Replaces the document with the HTML; the history starts again.", (s, html: string) => { s.setHtml(String(html)); }],
    ["insertText", "mapped", "Types the text at the caret.", (s, text: string) => { s.run("text.insert", { text: String(text) }); }],
    ["replaceSelection", "approximated", "Types the text over the selection (the range arguments are not used).", (s, text: string) => { s.run("text.insert", { text: String(text) }); }],
    ["exec", "approximated", "Runs bold, italic, strike, code, hr, blockQuote, codeBlock, bulletList, orderedList, taskList, indent, outdent, heading, addLink and addImage; throws for others.", (s, name: string, payload?: unknown) => {
      const fn = COMMANDS[name];
      if (!fn) throw new Error(`Toast UI command "${name}" has no counterpart here.`);
      fn(s, payload);
    }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["blur", "mapped", "Takes the focus off.", (s) => { s.blur(); }],
    ["hide", "mapped", "Hides the editor.", (s) => { s.element.hidden = true; }],
    ["show", "mapped", "Shows the editor.", (s) => { s.element.hidden = false; }],
    ["reset", "mapped", "Empties the document.", (s) => { s.setHtml(""); }],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["isMarkdownMode", "approximated", "Always false: the editor is in its visual mode.", () => false],
    ["isWysiwygMode", "approximated", "Always true: the editor is in its visual mode.", () => true],
    ["isViewer", "mapped", "False: this is the editor.", () => false],
    ["changeMode", "ignored", "There is one visual mode.", undefined as never],
    ["setPlaceholder", "mapped", "Sets the hint shown while the editor is empty.", (s, text: string) => { s.element.setAttribute("placeholder", String(text)); }],
  ];

  const explicitKept = explicitMethods.filter((m) => m[1] !== "ignored");

  const methods: MethodEntry[] = [
    ...explicitKept,
    ...classify(words(documented.methods), explicitKept.map((r) => r[0]), [
      [/^(changeMode|changePreviewStyle|getCurrentPreviewStyle|getHeight|setHeight|getMinHeight|setMinHeight|getScrollTop|setScrollTop|moveCursorToEnd|moveCursorToStart|insertToolbarItem|removeToolbarItem|getEditorElements)$/, "ignored", "No counterpart: there is one visual mode and no preview; the size, scroll and toolbar items are set with CSS and the interface's layout."],
      [/^(addCommand|addHook|removeHook|addWidget|replaceWithWidget)$/, "refused", "Registers a command, hook or widget against Toast UI's own objects. Add behavior with a plugin (see the plugin guide)."],
      [/./, "refused", "Counts positions in the markdown or in Toast UI's own ranges. Use the selection and our commands."],
    ]),
  ];

  const detail = (): unknown[] => [];

  const events: EventEntry[] = [
    ["load", "mapped", "The editor is built and usable.", "ready", detail],
    ["change", "mapped", "Sent after each edit.", "change", detail],
    ["caretChange", "approximated", "Sent when the selection moves.", "selection", detail],
    ["focus", "mapped", "The editor gained the focus.", "focus", detail],
    ["blur", "mapped", "The editor lost the focus.", "blur", detail],
    ["keydown", "refused", "A browser event: listen on the instance's `element`."],
    ["keyup", "refused", "A browser event: listen on the instance's `element`."],
    ["beforePreviewRender", "ignored", "There is no preview."],
    ["beforeConvertWysiwygToMarkdown", "ignored", "There is no conversion step: the markdown methods convert on demand."],
  ];

  return defineCompat({ product: "Toast UI Editor", version: documented.version, source: "the API pages of the Toast UI Editor documentation", options, methods, events });
}

/** Toast UI Editor 3.2.2, as a compatibility package: `compat.mount(host, options)`. */
export const compat = /* @__PURE__ */ build();
