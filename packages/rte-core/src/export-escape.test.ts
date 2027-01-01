// A document handed to the engine as an object is not checked the way HTML is: whatever its fields hold, each stays inside its own attribute.
import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import type { Doc } from "./model.ts";

const bad = '"><img src=x onerror=alert(1)>';
const p = { type: "p", content: [{ type: "text", text: "a", marks: [] }] };
const item = { content: [], children: [] };
const table = (fields: object, cell: object = {}): object => ({ type: "table", rows: [[{ blocks: [p], colspan: 1, rowspan: 1, ...cell }]], ...fields });
const image = (fields: object): object => ({ type: "p", content: [{ type: "image", src: "a.png", ...fields }] });
const span = { valueOf: () => 2, toString: () => bad };

const cases: Record<string, object> = {
  "list style": { type: "ul", items: [item], style: bad }, "list start": { type: "ol", items: [item], start: bad }, "list class": { type: "ul", items: [item], class: bad },
  "table width": table({ width: bad }), "column width": table({ widths: [bad] }), "row height": table({ heights: [bad] }), "table class": table({ class: bad }), "table caption": table({ caption: bad }),
  "cell background": table({}, { background: bad }), "cell alignment": table({}, { valign: bad }), "cell colspan": table({}, { colspan: span }), "cell rowspan": table({}, { rowspan: span }),
  "image width": image({ width: bad }), "image height": image({ height: bad }), "image address": image({ src: bad }), "image description": image({ alt: bad }),
  "heading level": { type: "h", level: bad, content: [] }, "alignment": { ...p, align: bad }, "indent": { ...p, indent: bad }, "direction": { ...p, dir: bad }, "anchor": { ...p, id: bad }, "class": { ...p, class: bad },
};

for (const [name, block] of Object.entries(cases)) {
  test(`${name}: markup in it does not become an element`, () => {
    const html = exportHtml({ blocks: [block] } as unknown as Doc);
    // With every quoted value taken out, a tag that still says onerror came from the field.
    assert.doesNotMatch(html.replace(/"[^"]*"/g, '""'), /<[^>]*onerror/, html);
  });
}
