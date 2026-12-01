import assert from "node:assert/strict";
import { test } from "node:test";
import { PICTURE_ADDRESS, results } from "./judge.mjs";

const complete = () => ({
  editors: 1, errors: [], startShown: true, submitted: "<p>Hello marker42</p>", reloaded: true,
  pressedBefore: false, pressedAfter: true, boldHtml: "<p><strong>Hello</strong></p>",
  listHtml: "<ul><li><p>Hello</p></li></ul>", tableHtml: "<p>Hello</p><table><tbody></tbody></table>",
  noticeAtStart: false, savedShown: true, noticeAfterLoad: false, noticeAfterTyping: true, noticeAfterReload: false, unsavedErrors: [],
  uploads: ["image/png"], pictureHtml: `<p>Hello<img src="${PICTURE_ADDRESS}" alt=""></p>`, pictureErrors: [],
  toolbarEditors: 1, toolbars: 1, themeLoaded: true, toolbarBold: true, toolbarBrightness: 0.01, toolbarErrors: [],
});
const failed = (observed) => results(observed).filter((r) => !r.pass).map((r) => r.task);

test("seven tasks, all passed on a complete observation", () => {
  assert.equal(results(complete()).length, 7);
  assert.deepEqual(failed(complete()), []);
});

test("each task fails alone when what it needs is missing", () => {
  const cases = [
    ["editor", { editors: 0 }], ["editor", { errors: ["ReferenceError: x"] }],
    ["form", { startShown: false }], ["form", { submitted: "<p>Hello</p>" }], ["form", { reloaded: false }],
    ["bold", { pressedBefore: true }], ["bold", { pressedAfter: false }], ["bold", { boldHtml: "<p>Hello</p>" }],
    ["list and table", { listHtml: undefined }], ["list and table", { tableHtml: "<p>Hello</p>" }],
    ["unsaved changes", { noticeAtStart: true }], ["unsaved changes", { savedShown: false }], ["unsaved changes", { noticeAfterLoad: true }],
    ["unsaved changes", { noticeAfterTyping: false }], ["unsaved changes", { noticeAfterReload: true }], ["unsaved changes", { unsavedErrors: ["TypeError: x"] }],
    ["picture upload", { uploads: [] }], ["picture upload", { pictureHtml: "<p>Hello</p>" }],
    ["picture upload", { pictureHtml: `<p><img src="data:image/png;base64,AA=="><img src="${PICTURE_ADDRESS}"></p>` }],
    ["picture upload", { pictureHtml: `<p>${PICTURE_ADDRESS}</p>` }], ["picture upload", { pictureErrors: ["TypeError: x"] }],
    ["toolbar and theme", { toolbarEditors: 0 }], ["toolbar and theme", { toolbars: 0 }], ["toolbar and theme", { themeLoaded: false }],
    ["toolbar and theme", { toolbarBold: false }], ["toolbar and theme", { toolbarBrightness: 0.9 }], ["toolbar and theme", { toolbarBrightness: undefined }],
    ["toolbar and theme", { toolbarErrors: ["TypeError: x"] }],
  ];
  for (const [task, change] of cases) assert.deepEqual(failed({ ...complete(), ...change }), [task], JSON.stringify(change));
});

test("nothing observed passes nothing", () => {
  assert.equal(failed({}).length, 7);
});
