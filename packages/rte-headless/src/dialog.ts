// A modal dialog: focus moves in, Tab stays inside, Escape cancels, the page behind is out of reach, and focus goes back to where it
// came from. It uses the browser's own `<dialog>` when the element is one, which gives all of that for free; otherwise it does the work.
import type { Field, FieldChoice, Warning } from "@rathkit/rte-core";
import { uniqueId } from "./disclosure.ts";
import type { Unsubscribe } from "./types.ts";

/** What `createDialog` takes: the dialog element, what opened it (focus goes back there), the editor to return focus to, and what to do on close. */
export interface DialogOptions {
  readonly dialog: HTMLElement;
  /** What opened it; focus returns here. If it is gone, focus goes to the editor. */
  readonly opener?: HTMLElement | null;
  readonly editor?: { focus(): void };
  readonly onClose?: (result: "submit" | "cancel") => void;
  /** Called with a problem the helper carried on from, such as a dialog with no name (`missing-label`). Same shape as the editor's `onWarning`. Default: the console. */
  readonly onWarning?: (warning: Warning) => void;
}

/** A modal dialog's behavior: open and close it, whether it is open, and take its listeners away. */
export interface Dialog {
  readonly isOpen: boolean;
  open(): void;
  close(result?: "submit" | "cancel"): void;
  destroy: Unsubscribe;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Makes a modal dialog behave: focus moves in and stays in, Escape closes it, and focus goes back to what opened it. */
export function createDialog(options: DialogOptions): Dialog {
  const { dialog } = options;
  const handler = options.onWarning ?? ((w: Warning) => console.warn(`[rte] ${w.code}: ${w.message}`));
  // A handler that throws must not stop the dialog from being made.
  const warn = (warning: Warning): void => { try { handler(warning); } catch { /* the handler's own failure is not ours to raise */ } };
  const native = typeof HTMLDialogElement !== "undefined" && dialog instanceof HTMLDialogElement && typeof dialog.showModal === "function";
  if (!dialog.hasAttribute("aria-labelledby") && !dialog.hasAttribute("aria-label")) warn({ code: "missing-label", message: "A dialog needs a name: give it aria-labelledby or aria-label." });
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  let isOpen = false;
  let result: "submit" | "cancel" = "cancel";

  const focusable = (): HTMLElement[] => [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => !e.closest("[hidden]") && e.getAttribute("aria-hidden") !== "true");
  const returnFocus = (): void => {
    const opener = options.opener;
    if (opener && opener.isConnected) opener.focus();
    else options.editor?.focus();
  };
  const finish = (): void => {
    if (!isOpen) return;
    isOpen = false;
    dialog.setAttribute("data-state", "closed");
    returnFocus();
    options.onClose?.(result);
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    // A key that belongs to an input method's composition is the input method's, Escape included.
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close("cancel");
    } else if (e.key === "Tab" && !native) {
      const list = focusable();
      if (list.length === 0) return;
      const first = list[0] as HTMLElement;
      const last = list[list.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  // The browser's own dialog cancels on Escape by itself, so while an input method is composing that is held back here too.
  let composing = false;
  const onComposition = (e: Event): void => { composing = e.type === "compositionstart"; };
  const onCancel = (e: Event): void => { e.preventDefault(); if (!composing) close("cancel"); };
  dialog.addEventListener("keydown", onKeyDown);
  dialog.addEventListener("compositionstart", onComposition);
  dialog.addEventListener("compositionend", onComposition);
  if (native) dialog.addEventListener("cancel", onCancel);

  function close(how: "submit" | "cancel" = "cancel"): void {
    if (!isOpen) return;
    result = how;
    if (native) (dialog as HTMLDialogElement).close();
    else dialog.hidden = true;
    finish();
  }
  function open(): void {
    if (isOpen) return;
    isOpen = true;
    result = "cancel";
    dialog.setAttribute("data-state", "open");
    if (native) (dialog as HTMLDialogElement).showModal();
    else dialog.hidden = false;
    const target = dialog.querySelector<HTMLElement>("[autofocus]") ?? focusable()[0] ?? dialog;
    if (target === dialog && !dialog.hasAttribute("tabindex")) dialog.tabIndex = -1;
    target.focus();
  }
  return {
    get isOpen() { return isOpen; },
    open, close,
    destroy() {
      dialog.removeEventListener("keydown", onKeyDown);
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("compositionstart", onComposition);
      dialog.removeEventListener("compositionend", onComposition);
    },
  };
}

/** The result of checking a dialog's fields: whether every field is valid, and the values read. */
export interface FormCheck {
  readonly ok: boolean;
  readonly values: Record<string, string | boolean>;
}

/** The words for what a field check finds wrong. `{label}` stands for the field's label. */
export interface FieldMessages {
  readonly required?: string;
  readonly url?: string;
}

/** The schemes a `url` field takes when none are given: the editor's default content policy. */
const DEFAULT_SCHEMES = ["http", "https", "mailto", "tel"];
const INVISIBLE = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;

/** Puts a problem next to a field (or, with no input, in the form's own slot) and ties it to the field; "" takes it away. */
function showProblem(form: HTMLElement, name: string, problem: string): HTMLElement | undefined {
  const input = name ? form.querySelector<HTMLElement>(`[name="${name}"]`) : null;
  const slot = form.querySelector<HTMLElement>(`[data-rte-error="${name}"]`);
  if (slot) slot.textContent = problem;
  if (!input) return slot ?? undefined;
  if (problem) {
    input.setAttribute("aria-invalid", "true");
    if (slot) {
      if (!slot.id) slot.id = uniqueId("rte-error");
      input.setAttribute("aria-describedby", slot.id);
    }
  } else {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
  return input;
}

/**
 * Checks a dialog's form against the fields an item asked for. Each field that is missing or wrong gets `aria-invalid` and is tied to
 * its message by `aria-describedby`; put an element marked `data-rte-error="<field name>"` where the message should appear. The first
 * bad field takes the focus, and the messages are announced when an announcer is given. In `messages`, `{label}` stands for the field's label.
 * A `url` field must use one of `schemes` (default: http, https, mailto, tel), or none (a relative address or `#place`); an address that
 * starts with `www.` gets `https://` in front. A field hidden with its row (`[hidden]`), and a choice that `fills` another field, give no value.
 */
export function checkFields(form: HTMLElement, fields: readonly Field[], messages: FieldMessages = {}, announce?: (message: string) => void, schemes: readonly string[] = DEFAULT_SCHEMES): FormCheck {
  const values: Record<string, string | boolean> = {};
  const problems: string[] = [];
  let firstBad: HTMLElement | undefined;
  for (const field of fields) {
    const input = form.querySelector<HTMLInputElement>(`[name="${field.name}"]`);
    if (!input || field.fills || input.closest?.("[hidden]")) continue;
    // A checkbox is a yes or no; everything else is its trimmed text.
    if (field.type === "checkbox") {
      values[field.name] = input.checked;
      continue;
    }
    let value = input.value.trim();
    if (field.type === "url" && /^www\./i.test(value)) input.value = value = `https://${value}`;
    values[field.name] = value;
    let problem = "";
    const probe = value.replace(INVISIBLE, "");
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe)?.[1]?.toLowerCase();
    if (field.required && value === "") problem = messages.required?.replaceAll("{label}", field.label) ?? `${field.label} is required.`;
    else if (value !== "" && field.type === "url" && (probe.includes("\\") || (scheme !== undefined && !schemes.includes(scheme)))) problem = messages.url?.replaceAll("{label}", field.label) ?? `${field.label} is not an address this editor allows.`;
    showProblem(form, field.name, problem);
    if (problem) {
      problems.push(problem);
      firstBad ??= input;
    }
  }
  if (firstBad) {
    firstBad.focus();
    announce?.(problems.join(" "));
  }
  return { ok: problems.length === 0, values };
}

/** What a submit handler says: nothing (or true) closes the dialog; false or words keep it open with that problem shown for the whole form. */
export type SubmitResult = void | boolean | string;

/** What `createFormDialog` needs: the elements you drew, the fields, the words, and what a submit does. */
export interface FormDialogOptions extends Omit<DialogOptions, "onClose"> {
  /** The form inside the dialog. Each field is an input, select or textarea with the field's `name`. */
  readonly form: HTMLFormElement;
  /** The fields, with labels in the interface's language (read at each submit, so a change of language is followed). */
  readonly fields: () => readonly Field[];
  /** Words for problems; `failed` is shown for the whole form when the submit handler says no and gives no words of its own. */
  readonly messages?: () => FieldMessages & { readonly failed?: string; readonly choose?: string };
  /** The schemes a `url` field accepts: the editor's content policy (`content.linkSchemes`). */
  readonly schemes?: () => readonly string[] | undefined;
  /** Says a problem aloud. */
  readonly announce?: (message: string) => void;
  /** A check of all the values after each field's own, in the interface's language: return the problem to keep the dialog open. */
  readonly validate?: (values: Readonly<Record<string, string | boolean>>) => { readonly message: string; readonly field?: string } | undefined;
  /** Runs what the dialog is for. May take time (an upload): the form is busy (`aria-busy`, submit buttons off) until it settles. */
  readonly onSubmit: (values: Readonly<Record<string, string | boolean>>) => SubmitResult | Promise<SubmitResult>;
  readonly onClose?: (result: "submit" | "cancel") => void;
}

/** A dialog that asks for values, from `createFormDialog`. */
export interface FormDialog extends Dialog {
  /**
   * Fills the fields and opens the dialog. `values` fills the fields it names (a checkbox from `true`); `choices` gives the choices of
   * a `choicesFrom` field, and a field that has none is hidden with its row (the element marked `data-rte-field="<name>"`).
   */
  open(values?: Readonly<Record<string, unknown>>, choices?: Readonly<Record<string, readonly FieldChoice[]>>): void;
  /** True while a submit that takes time is running. */
  readonly busy: boolean;
}

/**
 * A dialog that asks for values: the one behavior every dialog of the interface shares, for the styled interface and for a custom one.
 * On top of `createDialog` (focus in and back, Tab kept inside, Escape cancels) it makes Enter submit from any field but a textarea
 * (there Ctrl+Enter or Cmd+Enter does) and never while an input method is composing; checks each field, then `validate`, then runs
 * `onSubmit`, and closes only when that succeeds, so a refusal is shown, not lost; shows a problem for the whole form in the element
 * marked `data-rte-error=""`; and keeps the form busy while a submit that takes time runs.
 */
export function createFormDialog(options: FormDialogOptions): FormDialog {
  const { form } = options;
  let busy = false;
  const base = createDialog({ ...options, onClose: (result) => options.onClose?.(result) });
  const words = (): FieldMessages & { readonly failed?: string; readonly choose?: string } => options.messages?.() ?? {};
  const setBusy = (on: boolean): void => {
    busy = on;
    form.toggleAttribute("aria-busy", on);
    for (const b of form.querySelectorAll<HTMLButtonElement>("button[type=submit]")) b.disabled = on;
  };
  const fail = (message: string, field = ""): void => {
    const at = showProblem(form, field, message);
    (field ? at : form.querySelector<HTMLElement>("[name]:not([type=hidden])"))?.focus();
    options.announce?.(message);
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement;
    if (e.key !== "Enter" || e.isComposing || e.shiftKey || e.altKey) return;
    const area = target.tagName === "TEXTAREA";
    if (area ? !(e.ctrlKey || e.metaKey) : !(target.tagName === "INPUT" || target.tagName === "SELECT")) return;
    e.preventDefault();
    form.requestSubmit();
  };
  // Choosing a place in a list that fills another field writes it there.
  const onChange = (e: Event): void => {
    const target = e.target as HTMLSelectElement;
    const field = options.fields().find((f) => f.name === target.name);
    const into = field?.fills ? form.querySelector<HTMLInputElement>(`[name="${field.fills}"]`) : null;
    if (into && target.value) into.value = target.value;
  };
  const onSubmit = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    const fields = options.fields();
    const messages = words();
    for (const f of fields) showProblem(form, f.name, "");
    showProblem(form, "", "");
    const check = checkFields(form, fields, messages, options.announce, options.schemes?.() ?? DEFAULT_SCHEMES);
    if (!check.ok) return;
    const problem = options.validate?.(check.values);
    if (problem) { fail(problem.message, problem.field); return; }
    let result = options.onSubmit(check.values);
    if (result instanceof Promise) {
      setBusy(true);
      try { result = await result; } catch { result = false; } finally { setBusy(false); }
    }
    if (result === false || typeof result === "string") fail(typeof result === "string" ? result : messages.failed ?? "That could not be done.");
    else base.close("submit");
  };
  form.addEventListener("keydown", onKeyDown);
  form.addEventListener("change", onChange);
  form.addEventListener("submit", onSubmit);
  return {
    get isOpen() { return base.isOpen; },
    get busy() { return busy; },
    close: base.close,
    open(values = {}, choices = {}) {
      for (const f of options.fields()) {
        const input = form.querySelector<HTMLInputElement & HTMLSelectElement>(`[name="${f.name}"]`);
        if (!input) continue;
        if (f.choicesFrom) {
          const list = choices[f.name] ?? [];
          const empty = document.createElement("option");
          empty.value = "";
          empty.textContent = words().choose ?? "";
          input.replaceChildren(empty, ...list.map((c) => { const o = document.createElement("option"); o.value = c.value; o.textContent = c.label; return o; }));
          const row = form.querySelector<HTMLElement>(`[data-rte-field="${f.name}"]`);
          if (row) row.hidden = list.length === 0;
        }
        const given = values[f.name];
        if (f.type === "checkbox") input.checked = given === true;
        else input.value = typeof given === "string" || typeof given === "number" ? String(given) : "";
        showProblem(form, f.name, "");
      }
      showProblem(form, "", "");
      setBusy(false);
      base.open();
    },
    destroy() {
      base.destroy();
      form.removeEventListener("keydown", onKeyDown);
      form.removeEventListener("change", onChange);
      form.removeEventListener("submit", onSubmit);
    },
  };
}
