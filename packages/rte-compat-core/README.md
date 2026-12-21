# @rathkit/rte-compat-core

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The shared part of the compatibility packages (one for each editor you might be leaving). A compatibility package helps a page that uses another editor move to this one without rewriting everything first: it takes that editor's settings object, builds our editor from it, and answers that editor's methods and events over ours, until the page has moved to ours fully.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-core](https://rathkit.com/docs/rte/api/rte-compat-core/).

## Install

```sh
npm install @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, optional so that npm installs nothing you did not ask for), so install them alongside it. You do not usually install this one by hand: each compatibility package names it.

This package holds the table format and the code that uses a table.

## What a table says

Every setting, method and event of the other editor has one row: a name, how it is handled, and a note in our words.

| Fit | Meaning |
| --- | --- |
| `mapped` | The same behavior. |
| `approximated` | Close; the note says how. |
| `ignored` | Accepted, with no effect here (for a setting that only tunes something we do differently or not at all). |
| `refused` | Not supported. A warning, or an error with `strict: true`. A name that is not in the table is refused too. |

A table is written against one version of the other editor's documentation, which it names, and a test fails when the table and the list of documented names differ.

## Example

```js
import { defineCompat } from "@rathkit/rte-compat-core";

// A compatibility package is a table like this, one row for each setting, method and event of the other editor.
const compat = defineCompat({
  product: "Other", version: "1.0", source: "its documentation",
  options: [["html", "mapped", "the starting HTML", (value, plan) => { plan.html = String(value); }]],
  methods: [["getHtml", "mapped", "the document as HTML", (surface) => surface.html()]],
  events: [["text-change", "mapped", "after each edit", "change", (html) => [html]]],
});

const editor = compat.mount(document.querySelector("#editor"), { html: "<p>Hello</p>" });
editor.on("text-change", (html) => console.log(html));
```

The instance has the other editor's methods; its `element` is our `<rte-editor>`, and `whenReady()` gives the editor for the day the page stops using the old methods. `mount(host, options, { strict: true })` throws on anything that is refused instead of warning.

## Using with a coding agent

- Install the line above (a compatibility package names this one). Import `@rathkit/rte-element/define` once (and `@rathkit/rte-ui/element/define` for the styled interface).
- `mount(host, options)` replaces what is inside `host` with our editor; `destroy()` on its `surface` puts it back.
- `coverage` lists every row, for a report of what is supported.

This is a beta: names and behavior may change between releases. Use only the names found here or in the installed package.

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>.

## License

[Apache-2.0](LICENSE)
