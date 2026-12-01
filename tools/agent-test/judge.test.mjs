import assert from "node:assert/strict";
import { test } from "node:test";
import { results } from "./judge.mjs";

const complete = () => ({
  editors: 1, errors: [], startShown: true, submitted: "<p>Hello marker42</p>", reloaded: true,
  pressedBefore: false, pressedAfter: true, boldHtml: "<p><strong>Hello</strong></p>",
  listHtml: "<ul><li><p>Hello</p></li></ul>", tableHtml: "<p>Hello</p><table><tbody></tbody></table>",
});
const failed = (observed) => results(observed).filter((r) => !r.pass).map((r) => r.task);

test("four tasks, all passed on a complete observation", () => {
  assert.equal(results(complete()).length, 4);
  assert.deepEqual(failed(complete()), []);
});

test("each task fails alone when what it needs is missing", () => {
  const cases = [
    ["editor", { editors: 0 }], ["editor", { errors: ["ReferenceError: x"] }],
    ["form", { startShown: false }], ["form", { submitted: "<p>Hello</p>" }], ["form", { reloaded: false }],
    ["bold", { pressedBefore: true }], ["bold", { pressedAfter: false }], ["bold", { boldHtml: "<p>Hello</p>" }],
    ["list and table", { listHtml: undefined }], ["list and table", { tableHtml: "<p>Hello</p>" }],
  ];
  for (const [task, change] of cases) assert.deepEqual(failed({ ...complete(), ...change }), [task], JSON.stringify(change));
});

test("nothing observed passes nothing", () => {
  assert.equal(failed({}).length, 4);
});
