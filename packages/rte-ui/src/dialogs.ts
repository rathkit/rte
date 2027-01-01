// The dialogs of the toolbar, built the first time one is opened: the form from the item's fields, its headless behavior, and (for the
// Image dialog, when the editor can upload) the Upload tab, a part of its own that loads only then. `ui.ts` loads this file on first
// use, so an editor whose dialogs are never opened does not carry the code that builds them.
import type { Field, FieldChoice, UiItem } from "@rathkit/rte-core";
import { createFormDialog, type FormDialog } from "@rathkit/rte-headless";
import type { ImageDialogHooks } from "./image-dialog.ts";
import { keyOf } from "./messages.ts";
import type { MessageKey, PartName, UiEditor } from "./types.ts";

type DialogItem = Extract<UiItem, { kind: "dialog" }>;

export interface DialogsOptions {
  readonly editor: UiEditor;
  readonly root: HTMLElement;
  readonly part: <E extends HTMLElement>(el: E, name: PartName) => E;
  readonly message: (key: MessageKey, fallback?: string, values?: Record<string, string | number>) => string;
  readonly announce: (message: string) => void;
  /** Language and direction of the interface, put on an element of it. */
  readonly speak: (el: Element) => void;
  /** The next number for an element id (shared with the rest of the interface, so ids never repeat). */
  readonly nextId: () => number;
  /** The item with this id, wherever it is drawn (the toolbar or a menu). */
  readonly itemById: (id: string) => UiItem | undefined;
  readonly labelOf: (item: UiItem) => string;
  /** Whether the toolbar has an item with this id. */
  /** Whether the editor offers the item, shown in this toolbar or not. */
  readonly hasItem: (id: string) => boolean;
}

export interface Dialogs {
  /** Opens the dialog of an item (making it the first time). Focus returns to `opener` when it closes. */
  open(item: DialogItem, opener: HTMLElement): void;
  /** Words may have changed (a different language): write them again in every dialog that exists. */
  sync(): void;
  destroy(): void;
}

// `words`: each field's label and choice, with its key and its English words, so a change of language reaches an open dialog too.
// `opened`: the values the dialog was filled with this time, to tell a refusal from a submit that changed nothing.
interface Entry { dialog: FormDialog; element: HTMLDialogElement; form: HTMLFormElement; title: HTMLElement; ok: HTMLElement; cancel: HTMLElement; from: { opener: HTMLElement }; words: [HTMLElement, MessageKey, string][]; opened: (values: unknown) => void; image?: ImageDialogHooks }

export function createDialogs(o: DialogsOptions): Dialogs {
  const { editor, root, part, message } = o;
  const entries = new Map<string, Entry>();
  // Items whose dialog is being made (the Upload tab's code is on its way), so a second press does not make a second one.
  const making = new Set<string>();
  let destroyed = false;

  function sync(): void {
    for (const [id, d] of entries) {
      const item = o.itemById(id);
      if (!item || item.kind !== "dialog") continue;
      d.title.textContent = o.labelOf(item);
      d.ok.textContent = message("dialog.ok");
      d.cancel.textContent = message("dialog.cancel");
      for (const [el, key, english] of d.words) el.textContent = message(key, english);
    }
  }

  function build(item: DialogItem, opener: HTMLElement, enhance: typeof import("./image-dialog.ts").enhanceImageDialog | undefined): Entry {
    const element = part(document.createElement("dialog"), "dialog");
    const titleId = `rte-dialog-title-${o.nextId()}`;
    element.setAttribute("aria-labelledby", titleId);
    element.setAttribute("data-rte-dialog", item.id);
    const form = document.createElement("form");
    form.noValidate = true;
    const title = part(document.createElement("h2"), "dialog-title");
    title.id = titleId;
    form.appendChild(title);
    const words: [HTMLElement, MessageKey, string][] = [];
    // The toolbar's Upload button, when a description is required, is this same dialog on its upload side: it says its fields in the Image dialog's words.
    const kid = item.id === "image-upload" ? "image" : item.id;
    for (const field of item.fields) {
      const inputId = `rte-field-${o.nextId()}`;
      const label = part(document.createElement("label"), "field-label");
      label.htmlFor = inputId;
      words.push([label, keyOf.field(kid, field.name), field.label]);
      // A choice is a list to pick from, a textarea several lines; everything else is an input (they all read the same way: by name, with a value).
      const tag = field.type === "choice" ? "select" : field.type === "textarea" ? "textarea" : "input";
      const input = part(document.createElement(tag), "field") as HTMLInputElement;
      input.id = inputId;
      input.name = field.name;
      if (field.type === "choice") {
        for (const choice of field.choices ?? []) {
          const option = document.createElement("option");
          option.value = choice.value;
          words.push([option, keyOf.choice(kid, field.name, choice.value), choice.label]);
          input.appendChild(option);
        }
      } else if (tag === "input") {
        input.type = field.type === "checkbox" ? "checkbox" : "text";
        if (field.type === "url") input.inputMode = "url";
        input.autocomplete = "off";
      }
      if (field.required) input.required = true;
      const error = part(document.createElement("span"), "field-error");
      error.setAttribute("data-rte-error", field.name);
      // Each field sits in a row of its own, so a field with nothing to offer can be hidden with its label. A checkbox has its label after it.
      const row = part(document.createElement("div"), field.type === "checkbox" ? "field-check" : "field-row");
      row.setAttribute("data-rte-field", field.name);
      if (field.type === "checkbox") row.append(input, label, error);
      else row.append(label, input, error);
      form.append(row);
    }
    // A problem with the whole form (the command refused the values) is said here.
    const formError = part(document.createElement("p"), "dialog-error");
    formError.setAttribute("data-rte-error", "");
    formError.setAttribute("role", "alert");
    const actions = part(document.createElement("div"), "actions");
    const ok = part(document.createElement("button"), "action");
    ok.type = "submit";
    ok.setAttribute("data-primary", "");
    const cancel = part(document.createElement("button"), "action");
    cancel.type = "button";
    actions.append(cancel, ok);
    form.append(formError, actions);
    element.appendChild(form);
    root.appendChild(element);
    // The Image dialog gets an Upload tab and a drop zone when the editor can upload (the toolbar has the Upload image item).
    const image = enhance ? enhance({ itemId: item.id, form, dialog: element, part, message, words, editor, id: o.nextId }) : undefined;
    // Focus goes back to whatever opened the dialog this time, so the opener is read when the dialog closes.
    const from = { opener };
    // The fields as the person sees them, so a problem names the field in the interface's language.
    const fields = (): Field[] => item.fields.map((f) => ({ ...f, label: message(keyOf.field(kid, f.name), f.label) }));
    let opened: unknown;
    const dialog = createFormDialog({
      dialog: element, form, editor, get opener() { return from.opener; }, fields,
      messages: () => ({ required: message("field.required", "", { label: "{label}" }), url: message("field.url", "", { label: "{label}" }), failed: message("dialog.failed"), choose: message("field.choose") }),
      schemes: () => editor.engine?.importOptions.linkSchemes,
      announce: o.announce,
      validate: (values) => {
        const own = image?.check();
        if (own) return own;
        const problem = item.validate?.(values, editor.snapshot);
        return problem && { message: message((problem.key ?? "") as MessageKey, problem.message), ...(problem.field ? { field: problem.field } : {}) };
      },
      onSubmit: (values) => {
        const started = image?.submit(values);
        if (started !== undefined) return started;
        if (editor.commands.run(item.command, values)) return;
        // The command changed nothing: fine when nothing was changed in the dialog either; otherwise it refused, and the dialog says so.
        const before = opened !== null && typeof opened === "object" ? (opened as Record<string, unknown>) : {};
        return Object.entries(values).every(([k, v]) => (typeof v === "boolean" ? (before[k] === true) === v : String(before[k] ?? "") === v));
      },
    });
    cancel.addEventListener("click", () => dialog.close("cancel"));
    const entry: Entry = { dialog, element, form, title, ok, cancel, from, words, opened: (v) => { opened = v; }, ...(image ? { image } : {}) };
    entries.set(item.id, entry);
    o.speak(element);
    sync();
    return entry;
  }

  function show(item: DialogItem, entry: Entry, opener: HTMLElement): void {
    // Fill the dialog with what the command says is there now: the address of the link under the caret, say. A text value fills a
    // single-field dialog; an object fills the fields it names. A list of choices from the document comes from the command it names.
    const current = editor.commands.state(item.command).value;
    const values = current !== null && typeof current === "object" ? (current as Record<string, unknown>) : item.fields.length === 1 && item.fields[0] ? { [item.fields[0].name]: current } : {};
    const choices: Record<string, readonly FieldChoice[]> = {};
    for (const f of item.fields) {
      const list = f.choicesFrom ? editor.commands.state(f.choicesFrom).value : undefined;
      if (f.choicesFrom) choices[f.name] = Array.isArray(list) ? (list as FieldChoice[]) : [];
    }
    entry.opened(values);
    entry.image?.reset();
    entry.from.opener = opener;
    entry.dialog.open(values, choices);
  }

  function open(item: DialogItem, opener: HTMLElement): void {
    // A dialog that would change the document does not open when its command is unavailable (a read-only editor, say).
    if (!editor.commands.state(item.command).enabled) return;
    const entry = entries.get(item.id);
    if (entry) { show(item, entry, opener); return; }
    if (making.has(item.id)) return;
    const wantsUpload = item.id === "image-upload" || (item.id === "image" && o.hasItem("image-upload"));
    if (!wantsUpload) { show(item, build(item, opener, undefined), opener); return; }
    making.add(item.id);
    import("./image-dialog.ts").then(({ enhanceImageDialog }) => {
      if (destroyed || !editor.commands.state(item.command).enabled) return;
      show(item, build(item, opener, enhanceImageDialog), opener);
    }, () => undefined).finally(() => { making.delete(item.id); });
  }

  return {
    open,
    sync,
    destroy() {
      destroyed = true;
      for (const d of entries.values()) { d.dialog.destroy(); d.element.remove(); }
      entries.clear();
    },
  };
}
