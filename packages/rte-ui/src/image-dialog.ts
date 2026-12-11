// The Image dialog's Upload tab: a way to choose or drop a picture, next to the address the dialog always had. It adds to the form that
// `openDialog` made (the description and the decorative box stay below, and apply to both ways), and decides nothing about the upload:
// it runs `image.upload`, and the list of uploads (`uploads.ts`) shows how it goes.
import type { PartName, MessageKey } from "./types.ts";

type Words = [HTMLElement, MessageKey, string][];

export interface ImageDialogOptions {
  /** "image" has both ways, "image-upload" (the toolbar's Upload button when a description is required) only the upload. */
  readonly itemId: string;
  readonly form: HTMLFormElement;
  readonly dialog: HTMLElement;
  readonly part: <E extends HTMLElement>(el: E, name: PartName) => E;
  readonly message: (key: MessageKey, fallback?: string, values?: Record<string, string | number>) => string;
  /** Where the words of the new parts are listed, so a change of language reaches them. */
  readonly words: Words;
  readonly editor: { readonly commands: { run(name: string, arg?: unknown): boolean }; readonly snapshot: { readonly selection: { readonly focus: { readonly path: readonly number[]; readonly offset: number } } } };
  readonly id: () => number;
}

export interface ImageDialogHooks {
  /** Called as the dialog opens: nothing chosen, the Upload tab showing, and the place the picture will go is the caret now. */
  reset(): void;
  /** A problem with the upload tab (nothing chosen), or nothing. */
  check(): { readonly message: string; readonly field: string } | undefined;
  /** On the Upload tab: starts the upload and says whether it was accepted. On the address tab: undefined, so the dialog does its usual work. */
  submit(values: Readonly<Record<string, string | boolean>>): boolean | undefined;
}

const sizeOf = (bytes: number): string => bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

export function enhanceImageDialog(o: ImageDialogOptions): ImageDialogHooks {
  const { form, dialog, part, message, words } = o;
  const both = o.itemId === "image";
  const first = form.querySelector<HTMLElement>("[data-rte-field]");
  const n = o.id();

  // ---- the Upload panel: a label around the real file input (so it stays in the tab order and works without a drop) ----
  const panel = document.createElement("div");
  panel.id = `rte-image-upload-${n}`;
  const zone = part(document.createElement("label"), "drop-zone");
  const drop = document.createElement("span");
  drop.setAttribute("data-rte-part", "drop-text");
  const dropTouch = document.createElement("span");
  dropTouch.setAttribute("data-rte-part", "drop-text-touch");
  const input = document.createElement("input");
  input.type = "file";
  input.name = "file";
  input.accept = "image/*";
  input.setAttribute("data-rte-part", "drop-input");
  const note = part(document.createElement("p"), "drop-note");
  note.setAttribute("aria-live", "polite");
  const error = part(document.createElement("span"), "field-error");
  error.setAttribute("data-rte-error", "file");
  zone.append(drop, dropTouch, input);
  panel.append(zone, note, error);
  words.push([drop, "imageDialog.drop", "Drop an image here, or choose one"], [dropTouch, "imageDialog.dropTouch", "Choose a photo"]);
  first?.before(panel);

  // ---- the tabs (only when the address is another way) --------------------------------------------------------------
  const tabs: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [panel];
  let current = 0;
  const show = (index: number, focus = false): void => {
    current = index;
    tabs.forEach((tab, i) => { tab.setAttribute("aria-selected", String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
    panels.forEach((p, i) => { p.hidden = i !== index; });
    if (focus) tabs[index]?.focus();
  };
  if (both && first) {
    const list = part(document.createElement("div"), "tabs");
    list.setAttribute("role", "tablist");
    const names: [MessageKey, string][] = [["imageDialog.tabUpload", "Upload"], ["imageDialog.tabAddress", "By address"]];
    list.setAttribute("aria-label", message("imageDialog.tabs", "How to add the image"));
    names.forEach(([key, english], i) => {
      const tab = part(document.createElement("button"), "tab");
      tab.type = "button";
      tab.id = `rte-image-tab-${n}-${i}`;
      tab.setAttribute("role", "tab");
      tab.textContent = message(key, english);
      words.push([tab, key, english]);
      tabs.push(tab);
      list.appendChild(tab);
    });
    panels.push(first);
    panel.setAttribute("role", "tabpanel");
    first.setAttribute("role", "tabpanel");
    tabs.forEach((tab, i) => { tab.setAttribute("aria-controls", (panels[i] as HTMLElement).id || ((panels[i] as HTMLElement).id = `rte-image-panel-${n}-${i}`)); (panels[i] as HTMLElement).setAttribute("aria-labelledby", tab.id); tab.addEventListener("click", () => show(i)); });
    list.addEventListener("keydown", (e) => {
      const rtl = getComputedStyle(list).direction === "rtl";
      const to = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : e.key === "ArrowRight" ? current + (rtl ? -1 : 1) : e.key === "ArrowLeft" ? current + (rtl ? 1 : -1) : undefined;
      if (to === undefined) return;
      e.preventDefault();
      show((to + tabs.length) % tabs.length, true);
    });
    panel.before(list);
  }

  // ---- choosing and dropping --------------------------------------------------------------------------------------------
  let chosen: File | undefined;
  let at: { path: readonly number[]; offset: number } | undefined;
  const problem = (text: string): void => {
    error.textContent = text;
    if (text) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", error.id ||= `rte-image-error-${n}`); }
    else { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); }
  };
  const choose = (file: File | undefined): void => {
    problem("");
    if (!file) { chosen = undefined; note.textContent = ""; return; }
    if (!file.type.startsWith("image/")) { chosen = undefined; input.value = ""; note.textContent = message("imageDialog.notImage", "", { name: file.name }); return; }
    chosen = file;
    note.textContent = message("imageDialog.chosen", "", { name: file.name, size: sizeOf(file.size) });
  };
  input.addEventListener("change", () => choose(input.files?.[0]));
  // A drop anywhere in the dialog is for the dialog: the browser would otherwise open the file in the window.
  const hasFiles = (e: DragEvent): boolean => [...(e.dataTransfer?.types ?? [])].includes("Files");
  dialog.addEventListener("dragenter", (e) => { if (hasFiles(e as DragEvent)) { e.preventDefault(); zone.setAttribute("data-rte-over", ""); } });
  dialog.addEventListener("dragover", (e) => { if (hasFiles(e as DragEvent)) { e.preventDefault(); zone.setAttribute("data-rte-over", ""); } });
  dialog.addEventListener("dragleave", (e) => { if (!dialog.contains((e as DragEvent).relatedTarget as Node | null)) zone.removeAttribute("data-rte-over"); });
  dialog.addEventListener("drop", (e) => {
    zone.removeAttribute("data-rte-over");
    if (!hasFiles(e as DragEvent)) return;
    e.preventDefault();
    const files = [...((e as DragEvent).dataTransfer?.files ?? [])];
    const file = files.find((f) => f.type.startsWith("image/")) ?? files[0];
    if (both) show(0);
    choose(file);
    // Keep the input in step, so a form reading it sees the file too (a browser that will not let it is no loss: the file is kept here).
    try { if (chosen && (e as DragEvent).dataTransfer) input.files = (e as DragEvent).dataTransfer?.files ?? null; } catch { /* kept in `chosen` */ }
  });

  return {
    reset() {
      chosen = undefined;
      input.value = "";
      note.textContent = "";
      problem("");
      zone.removeAttribute("data-rte-over");
      at = o.editor.snapshot.selection.focus;
      show(0);
    },
    check() {
      return current === 0 && !chosen ? { message: message("imageDialog.noFile", "Choose a picture first."), field: "file" } : undefined;
    },
    submit(values) {
      if (current !== 0 || !chosen) return undefined;
      const alt = typeof values.alt === "string" ? values.alt : "";
      return o.editor.commands.run("image.upload", { file: chosen, ...(alt ? { alt } : {}), ...(values.decorative === true ? { decorative: true } : {}), ...(at ? { at } : {}) });
    },
  };
}
