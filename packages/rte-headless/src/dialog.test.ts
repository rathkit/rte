import assert from "node:assert/strict";
import { test } from "node:test";
import type { Warning } from "@rathkit/rte-core";
import { checkFields, createDialog } from "./dialog.ts";

/** Just enough of an element for the helper to start; there is no DOM in these tests. */
const element = (attributes: Record<string, string> = {}) => {
  const attrs = new Map(Object.entries(attributes));
  return {
    hasAttribute: (name: string) => attrs.has(name),
    setAttribute: (name: string, value: string) => void attrs.set(name, value),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as HTMLElement;
};

test("a dialog with no name is reported as a missing-label warning", () => {
  const seen: Warning[] = [];
  createDialog({ dialog: element(), onWarning: (w) => seen.push(w) });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.code, "missing-label");
  assert.match(seen[0]?.message ?? "", /needs a name/);
});

test("a dialog with aria-label or aria-labelledby reports nothing", () => {
  const seen: Warning[] = [];
  createDialog({ dialog: element({ "aria-label": "Link" }), onWarning: (w) => seen.push(w) });
  createDialog({ dialog: element({ "aria-labelledby": "t" }), onWarning: (w) => seen.push(w) });
  assert.deepEqual(seen, []);
});

test("with no handler the warning goes to the console in the editor's format", () => {
  const lines: string[] = [];
  const original = console.warn;
  console.warn = (line: string) => void lines.push(line);
  try { createDialog({ dialog: element() }); } finally { console.warn = original; }
  assert.deepEqual(lines, ["[rte] missing-label: A dialog needs a name: give it aria-labelledby or aria-label."]);
});

test("a handler that throws does not stop the dialog from being made", () => {
  const dialog = createDialog({ dialog: element(), onWarning: () => { throw new Error("handler"); } });
  assert.equal(dialog.isOpen, false);
});

test("a field's message names the field: {label} in a given message stands for its label", () => {
  const input = { value: "", setAttribute: () => undefined, removeAttribute: () => undefined, focus: () => undefined } as unknown as HTMLInputElement;
  const slot = { id: "x", textContent: "" };
  const form = { querySelector: (s: string) => (s.startsWith("[name") ? input : slot) } as unknown as HTMLElement;
  const heard: string[] = [];
  const check = checkFields(form, [{ name: "href", type: "url", label: "Adresse", required: true }], { required: "{label} ist erforderlich." }, (m) => heard.push(m));
  assert.equal(check.ok, false);
  assert.equal(slot.textContent, "Adresse ist erforderlich.");
  assert.deepEqual(heard, ["Adresse ist erforderlich."]);
});

/** A form of plain objects: one text input per name, and an error slot for each. */
const fakeForm = (values: Record<string, string>) => {
  const inputs = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { name, value, attrs: new Map<string, string>(), setAttribute(k: string, v: string) { this.attrs.set(k, v); }, removeAttribute(k: string) { this.attrs.delete(k); }, focus: () => undefined }]));
  const slots: Record<string, { id: string; textContent: string }> = {};
  const form = {
    querySelector: (s: string) => {
      const name = /\[name="([^"]*)"\]/.exec(s)?.[1];
      if (name !== undefined) return inputs[name] ?? null;
      const slot = /data-rte-error="([^"]*)"/.exec(s)?.[1] ?? "";
      return (slots[slot] ??= { id: `e-${slot}`, textContent: "" });
    },
  } as unknown as HTMLElement;
  return { form, inputs, slots };
};

test("an address is checked against the schemes given: the editor's content policy, not a fixed list", () => {
  const field = [{ name: "href", type: "url" as const, label: "Address" }];
  const ftp = fakeForm({ href: "ftp://files.test/a" });
  assert.equal(checkFields(ftp.form, field).ok, false, "the default schemes do not take ftp");
  assert.equal(checkFields(ftp.form, field, {}, undefined, ["http", "https", "ftp"]).ok, true, "a policy that allows ftp does");
  const tel = fakeForm({ href: "tel:+15550100" });
  assert.equal(checkFields(tel.form, field, {}, undefined, ["http", "https", "mailto"]).ok, false, "a strict policy refuses tel");
  for (const bad of ["javascript:alert(1)", " java\tscript:x", "C:\\x"]) assert.equal(checkFields(fakeForm({ href: bad }).form, field).ok, false, bad);
  for (const good of ["#intro", "/page", "page.html", "mailto:a@b.test"]) assert.equal(checkFields(fakeForm({ href: good }).form, field).ok, true, good);
});

test("an address that starts with www. gets https:// in front, in the field and in the values", () => {
  const { form, inputs } = fakeForm({ href: "www.example.test/a" });
  const check = checkFields(form, [{ name: "href", type: "url", label: "Address" }]);
  assert.equal(check.values.href, "https://www.example.test/a");
  assert.equal(inputs.href?.value, "https://www.example.test/a");
});

test("a choice that fills another field gives no value of its own", () => {
  const { form } = fakeForm({ href: "#a", anchor: "#a" });
  const check = checkFields(form, [{ name: "href", type: "url", label: "Address" }, { name: "anchor", type: "choice", label: "Place", fills: "href" }]);
  assert.deepEqual(check.values, { href: "#a" });
});
