// A page that uses CKEditor 5 can move to this editor in steps: `compat.mount(host, config)` builds our editor from the configuration object the page gives `create`, and the instance
// answers the editor's methods (`getData`, `setData`, `execute`, `focus`, `enableReadOnlyMode`) and events. Every top-level configuration option, the nested options of the image,
// table, heading, link and list settings, and the editor's methods and events that the CKEditor 5 API pages list have a row, with what it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    undo: "undo", redo: "redo", bold: "bold", italic: "italic", underline: "underline", strikethrough: "strike", subscript: "subscript", superscript: "superscript", heading: "block",
    bulletedList: "list-bulleted", numberedList: "list-numbered", todoList: "list-check", outdent: "outdent", indent: "indent", link: "link", insertImage: "image", uploadImage: "image",
    imageUpload: "image", insertTable: "table", blockQuote: "quote", sourceEditing: "source", removeFormat: "clear-format", horizontalLine: "rule",
    code: null, codeBlock: null, fontSize: null, fontFamily: null, fontColor: null, fontBackgroundColor: null, alignment: null, mediaEmbed: null, specialCharacters: null, highlight: null,
    findAndReplace: null, pageBreak: null, htmlEmbed: null,
  };

  /** The layout of a toolbar given as a list of button names (`|` splits groups) or as an object with `items`. */
  function layoutOf(toolbar: unknown): string | false | undefined {
    if (toolbar === false) return false;
    const items = Array.isArray(toolbar) ? toolbar : toolbar && typeof toolbar === "object" ? (toolbar as { items?: unknown }).items : undefined;
    if (!Array.isArray(items)) return undefined;
    const groups: string[][] = [[]];
    for (const item of items) { if (item === "|" || item === "-") groups.push([]); else if (typeof item === "string") groups.at(-1)!.push(item); }
    return layoutFrom(groups, BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["initialData", "mapped", "The starting HTML.", (v, p) => { p.html = String(v); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["label", "mapped", "The accessible name of the editor.", (v, p) => { p.label = typeof v === "string" ? v : ""; }],
    ["toolbar", "approximated", "The buttons become our toolbar layout, group by group; buttons with no item of ours are left out. False removes the toolbar.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; }],
    ["toolbar.items", "approximated", "The buttons become our toolbar layout (see the toolbar row).", (v, p) => { const l = layoutOf({ items: v }); if (l !== undefined) p.layout = l; }],
    ["root.initialData", "mapped", "The starting HTML.", (v, p) => { p.html = String(v); }],
    ["root.placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["root.label", "mapped", "The accessible name of the editor.", (v, p) => { p.label = String(v); }],
    ["link.defaultProtocol", "ignored", "Typed addresses are linked by the link feature's own rules.", () => undefined],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(plugins|extraPlugins|removePlugins|substitutePlugins|context|experimentalFlags|translations|locale|language(\..*)?|licenseKey)$/, "ignored", "No counterpart: features are the packages you add, and the editor's language and license are not set by this object."],
      [/^(image|table|heading|link|list)\.(toolbar|contentToolbar|tableToolbar|options|decorators|styles.*|properties|insert|upload|resizeOptions|resizeUnit)$/, "refused", "Lists toolbar items or definitions in CKEditor's own syntax. Add or hide items with the interface's layout."],
      [/^(collaboration|comments|commentsOnly|trackChanges|trackChangesData|revisionHistory|presenceList|users|sidebar|annotations|ckbox|cloudServices|uploadcare|ai|email|pagination|exportPdf|exportWord|importWord|template|mergeFields|slashCommand)$/, "refused", "A feature that needs CKEditor's own services or plugins; there is no counterpart."],
      [/^(balloonToolbar|blockToolbar|menuBar|ui|simpleUpload)(\..*)?$/, "ignored", "The selection toolbar, the menu, the interface placement and uploads follow the interface package's and the upload hooks' own settings (see UPLOADS.md)."],
      [/./, "ignored", "Accepted, with no effect here (the feature's own settings, or placement and licensing options)."],
    ]),
  ];

  const COMMANDS: Record<string, (s: Surface, value: unknown) => void> = {
    bold: (s) => { s.run("format.bold"); }, italic: (s) => { s.run("format.italic"); }, underline: (s) => { s.run("format.underline"); }, strikethrough: (s) => { s.run("format.strike"); },
    subscript: (s) => { s.run("format.subscript"); }, superscript: (s) => { s.run("format.superscript"); }, code: (s) => { s.run("format.code"); },
    link: (s, v) => { s.run("link.set", { href: typeof v === "string" ? v : String((v as { href?: string } | undefined)?.href ?? v), newTab: false }); }, unlink: (s) => { s.run("link.remove"); },
    bulletedList: (s) => { s.run("list.bulleted"); }, numberedList: (s) => { s.run("list.numbered"); }, todoList: (s) => { s.run("list.checklist"); },
    blockQuote: (s) => { s.run("block.quote"); }, codeBlock: (s) => { s.run("block.code"); }, horizontalLine: (s) => { s.run("block.rule"); },
    indent: (s) => { s.run("block.indent"); }, outdent: (s) => { s.run("block.outdent"); }, undo: (s) => { s.run("history.undo"); }, redo: (s) => { s.run("history.redo"); },
    removeFormat: (s) => { s.run("format.clear"); }, selectAll: (s) => { s.run("selection.all"); }, insertText: (s, v) => { s.run("text.insert", { text: String((v as { text?: string } | undefined)?.text ?? v) }); },
    heading: (s, v) => { const m = /^heading([1-6])$/.exec(String((v as { value?: string } | undefined)?.value ?? "paragraph")); if (m) s.run("block.heading", Number(m[1])); else s.run("block.paragraph"); },
    alignment: (s, v) => { s.run("block.align", String((v as { value?: string } | undefined)?.value ?? "left")); },
  };

  const explicitMethods: MethodEntry[] = [
    ["getData", "mapped", "The document as HTML.", (s) => s.html()],
    ["setData", "mapped", "Replaces the document with the HTML; the history starts again.", (s, html: string) => { s.setHtml(String(html)); }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); return Promise.resolve(); }],
    ["enableReadOnlyMode", "approximated", "Makes the editor read-only (the lock id is not tracked: one disable lifts it).", (s) => { s.setReadOnly(true); }],
    ["disableReadOnlyMode", "approximated", "Makes the editor editable again (the lock id is not tracked).", (s) => { s.setReadOnly(false); }],
    ["execute", "approximated", "Runs the commands the table of this package lists (formats, links, lists, quote, code block, rule, indent, history, headings, alignment, text); throws for others.", (s, name: string, value?: unknown) => {
      const run = COMMANDS[name];
      if (!run) throw new Error(`CKEditor command "${name}" has no counterpart here.`);
      run(s, value);
    }],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(on|off|once)$/, "ignored", "Handled by the instance's own event methods."],
      [/^properties\./, "refused", "A property of CKEditor's own objects (model, view, plugins, commands, conversion). Use the element, the selection and our commands."],
      [/./, "refused", "Part of CKEditor's observable and emitter machinery, or its attribute store, which this editor does not have."],
    ]),
  ];

  const detail = (_d: unknown, s: Surface): unknown[] => [{ source: s.element }];

  const events: EventEntry[] = [
    ["ready", "mapped", "The editor is built and usable.", "ready", detail],
    ["destroy", "ignored", "Not sent: the page that destroys the editor knows it has."],
    ["change:isReadOnly", "refused", "Property-change events of CKEditor's observables have no counterpart; read the state from the element."],
    ["set:isReadOnly", "refused", "Property-change events of CKEditor's observables have no counterpart; read the state from the element."],
    ["change:state", "refused", "Property-change events of CKEditor's observables have no counterpart; read the state from the element."],
    ["set:state", "refused", "Property-change events of CKEditor's observables have no counterpart; read the state from the element."],
  ];

  return defineCompat({ product: "CKEditor 5", version: documented.version, source: "the editor configuration and editor class pages of the CKEditor 5 API reference", options, methods, events, dotted: true });
}

/** CKEditor 5 (API pages of 2026-12), as a compatibility package: `compat.mount(host, config)`. */
export const compat = /* @__PURE__ */ build();
