// A page that uses Trix can move to this editor in steps: `compat.mount(host, options)` builds our editor from what the page sets on the `trix-editor` element (its
// attributes and properties), and the instance answers the editor object's methods (`instance.insertString("x")`) and the element's events. Every attribute, property,
// method and event the Trix README documents has a row, with what it comes to here.
import { classify, defineCompat, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const TEXT: Record<string, string> = { bold: "format.bold", italic: "format.italic", strike: "format.strike" };

  const BLOCK: Record<string, [string, unknown?]> = { heading1: ["block.heading", 1], quote: ["block.quote"], code: ["block.code"], bullet: ["list.bulleted"], number: ["list.numbered"] };

  const explicitOptions: OptionEntry[] = [
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["autofocus", "mapped", "Focuses the editor once it is built.", (v, p) => { p.autofocus = v !== false; }],
    ["disabled", "mapped", "Blocks editing.", (v, p) => { p.disabled = v !== false; }],
    ["value", "mapped", "The starting HTML.", (v, p) => { p.html = String(v); }],
    ["required", "ignored", "Constraint validation belongs to the form, which our editor takes part in as any form-associated element does; the flag is not read here.", () => undefined],
    ["name", "mapped", "The name the editor's value is submitted under.", (v, p) => { p.options.name = String(v); }],
    ["aria-label", "mapped", "The accessible name.", (v, p) => { p.label = String(v); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(input|willCreateInput)$/, "ignored", "No hidden input is made: the editor is itself a form field."],
      [/^(toolbar|config\.toolbar.*)$/, "refused", "A custom toolbar is markup tied to Trix's own attributes. Choose the layout through the interface package's layout attribute, or add an item with `editor.ui.add`."],
      [/^(config\.textAttributes|config\.blockAttributes)$/, "refused", "Custom formats are defined against Trix's own document model. Add a format through a plugin."],
      [/^(render|config\.dompurify)$/, "refused", "Rendering and sanitizing follow the editor's content policy, not a hook; set the policy instead."],
      [/^(validity|class|id|aria-labelledby)$/, "ignored", "A property of the page's element that has no effect on the editor: style and label it as any element."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const run = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };

  const explicitMethods: MethodEntry[] = [
    ["insertString", "mapped", "Types the text at the caret.", (s, text: string) => { s.run("text.insert", { text }); }],
    ["insertLineBreak", "mapped", "Splits the paragraph, as Return does.", run("text.insert", { text: "\n" })],
    ["undo", "mapped", "Undoes the last step.", run("history.undo")],
    ["redo", "mapped", "Redoes the last undone step.", run("history.redo")],
    ["increaseNestingLevel", "mapped", "Indents the block.", run("block.indent")],
    ["decreaseNestingLevel", "mapped", "Outdents the block.", run("block.outdent")],
    ["activateAttribute", "approximated", "Applies bold, italic, strike, a link (the value is the address), a heading, quote, code or a list to the selection; other attributes throw.", (s, name: string, value?: string) => {
      if (name === "href") { s.run("link.set", { href: String(value), newTab: false }); return; }
      if (TEXT[name]) { if (!s.state(TEXT[name])?.active) s.run(TEXT[name]); return; }
      const block = BLOCK[name];
      if (!block) throw new Error(`Trix attribute "${name}" has no counterpart here: use bold, italic, strike, href, heading1, quote, code, bullet or number.`);
      s.run(block[0], block[1]);
    }],
    ["deactivateAttribute", "approximated", "Takes off bold, italic, strike or a link; a block attribute becomes a paragraph.", (s, name: string) => {
      if (name === "href") { s.run("link.remove"); return; }
      if (TEXT[name]) { if (s.state(TEXT[name])?.active) s.run(TEXT[name]); return; }
      if (BLOCK[name]) { s.run("block.paragraph"); return; }
      throw new Error(`Trix attribute "${name}" has no counterpart here.`);
    }],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(getSelectedRange|setSelectedRange|moveCursorInDirection|expandSelectionInDirection|getClientRectAtPosition|deleteInDirection|recordUndoEntry)$/, "refused", "Counts positions in characters or steps the caret one at a time, which the editor does not expose. Use the selection and our commands."],
      [/^(insertHTML|getDocument|loadJSON)$/, "refused", "Works on Trix's own document objects; read or set the whole HTML with `value` instead."],
      [/^(insertFile|insertAttachment)$/, "refused", "Files are inserted through the upload tab of the interface or the image command."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const events: EventEntry[] = [
    ["trix-initialize", "mapped", "The editor is built and usable.", "ready", () => []],
    ["trix-change", "mapped", "Sent after each edit.", "change", () => []],
    ["trix-focus", "mapped", "The editor gained the focus.", "focus", () => []],
    ["trix-blur", "mapped", "The editor lost the focus.", "blur", () => []],
    ["trix-selection-change", "approximated", "Sent when the selection moves.", "selection", () => []],
    ...classify(words(documented.events), ["trix-initialize", "trix-change", "trix-focus", "trix-blur", "trix-selection-change"], [
      [/^trix-(before-paste|paste)$/, "refused", "Paste runs through the editor's own rules; set the content policy to change what is kept."],
      [/^trix-(attachment|file)-.*$/, "refused", "Files go through the upload hooks of the image feature (see UPLOADS.md)."],
      [/./, "ignored", "No counterpart."],
    ]),
  ];

  return defineCompat({ product: "Trix", version: documented.version, source: "https://github.com/basecamp/trix/blob/main/README.md", options, methods, events, dotted: true });
}

/** Trix 2.1.21, as a compatibility package: `compat.mount(host, attributes)`. */
export const compat = /* @__PURE__ */ build();
