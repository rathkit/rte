---
title: "@rathkit/rte-compat-summernote"
description: "Moves a page off Summernote in steps: builds the editor from a Summernote settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-summernote` 0.7.0-beta.2

Moves a page off Summernote in steps: builds the editor from a Summernote settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-summernote";

// What the page passed to `$(el).summernote(options)`.
const note = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  toolbar: [["style", ["bold", "italic"]], ["insert", ["link", "picture"]]],
  callbacks: { onChange: (html) => console.log(html) },
});

note.call("code", "<p>Hello</p>");
console.log(note.call("code"));
```

## `@rathkit/rte-compat-summernote`

### `compat`

Constant. Import it from `@rathkit/rte-compat-summernote`.

Summernote 0.9.0, as a compatibility package: `compat.mount(host, summernoteOptions)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
