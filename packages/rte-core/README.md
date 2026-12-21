# @rathkit/rte-core

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor itself: the document model, HTML import and export, editing operations, commands and keys, the plugin host, the browser view, and the free plugins (lists, tables, find and replace, word-processor lists, SVG, images). The model does not touch the DOM, so it also runs in Node.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-core](https://rathkit.com/docs/rte/api/rte-core/).

## Install

```sh
npm install @rathkit/rte-core@next
```

No dependencies, and nothing runs when it is installed.

## Entry points

- `@rathkit/rte-core`: model, import and export, engine (no DOM)
- `@rathkit/rte-core/dom`: the browser view (`Editor`)
- `@rathkit/rte-core/standard`: the editor with the free plugins already added (`createEditor`)
- `@rathkit/rte-core/upgrade`: turns a `textarea` already in a form, or an element holding HTML, into that editor
- `@rathkit/rte-core/lists`, `/tables`, `/find`, `/word`, `/svg`, `/images`: the plugins, one entry point each

## Example

```js
import { createEditor } from "@rathkit/rte-core/standard";

const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");   // an unnamed editor is announced as just "text box"
document.body.append(surface);

const editor = createEditor({ element: surface, html: "<p>Hello</p>" });

editor.commands.run("format.bold");           // every action is a named command
editor.subscribe(() => console.log(editor.getHtml()));
```

Give the element an `aria-label` (or `aria-labelledby`): an unnamed editor is announced as just "text box".

## Using with a coding agent

- Install `@rathkit/rte-core@next`. In a browser import `createEditor` from `@rathkit/rte-core/standard`; the package root has the document model and engine and does not touch the DOM.
- Give the element you pass an `aria-label` or `aria-labelledby`.
- Without a bundler, use an import map that points each specifier you import at its file under `dist/` (the `exports` field of `package.json` lists them).
- `table.insert` takes `{ rows, cols, header }`. The table replaces an empty paragraph, and otherwise goes after the block the caret is in.
- What is kept and dropped when HTML is read is set by the content policy. A server that stores or shows the HTML still has to clean it.

```js
import { createEditor } from "@rathkit/rte-core/standard";

const element = document.createElement("div");
element.setAttribute("aria-label", "Body");
document.body.append(element);
const editor = createEditor({ element, html: "<p>Hello</p>" });

editor.on("change", (html) => console.log(html));       // after an edit that changes the HTML
editor.setHtml("<p>New text</p>");                      // replaces the document and its undo history; not reported as a change
console.log(editor.getHtml());

console.log(editor.commands.list().map((c) => c.name)); // every command this editor has
const changed = editor.commands.run("list.bulleted");   // false when it did not apply; it takes an existing bulleted list off again
console.log(changed, editor.commands.state("list.bulleted").active);
editor.commands.run("table.insert", { rows: 2, cols: 2 });
editor.commands.subscribe("format.bold", ({ enabled, active }) => console.log(enabled, active)); // for a button's state
```

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [COMMANDS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/COMMANDS.md), [EVENTS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/EVENTS.md), [CONTENT-POLICY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/CONTENT-POLICY.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
