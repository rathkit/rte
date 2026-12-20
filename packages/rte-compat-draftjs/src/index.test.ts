import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("props come to a plan, and the state's text is the starting content", () => {
  const state = { getCurrentContent: () => ({ getPlainText: () => "one\ntwo" }) };
  const plan = compat.plan({ editorState: state, placeholder: "Write", readOnly: true, handleReturn: () => "handled", tabIndex: 0 }, quiet);
  assert.equal(plan.html, "<p>one</p><p>two</p>");
  assert.deepEqual([plan.placeholder, plan.readOnly], ["Write", true]);
  assert.equal(plan.findings.find((f) => f.name === "handleReturn")?.fit, "refused");
});

test("onChange gets an editor-state-like object with the text", () => {
  fakePage([]);
  const texts: string[] = [];
  const s = compat.mount(new FakeEl() as never, { onChange: (st: any) => texts.push(st.getCurrentContent().getPlainText()) }, quiet) as any;
  s.element.value = "<p>hello</p>";
  s.element.fire("rte-change", { html: "<p>hello</p>" });
  assert.deepEqual(texts, ["hello\n"]);
});

test("module functions are refused with guidance", () => {
  assert.equal(compat.coverage.methods.find((m) => m.name === "RichUtils.toggleInlineStyle")?.fit, "refused");
  assert.equal(compat.coverage.methods.find((m) => m.name === "focus")?.fit, "mapped");
});
