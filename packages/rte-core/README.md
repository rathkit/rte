# @rathkit/rte-core

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor itself: the document model, HTML in and out, commands, the browser view, and the free plugins (lists, tables, find and replace, images and more). The model does not touch the page, so it also runs in Node.

## Install

```sh
npm install @rathkit/rte-core@next
```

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

## Using with a coding agent

- In a browser, import `createEditor` from `@rathkit/rte-core/standard`, which has the free plugins added. The package root is the model and engine without the page, `/dom` is the view alone, and `/upgrade` turns a `textarea` into the editor.
- Give the element an `aria-label` or `aria-labelledby`. Without one it is announced as just "text box".
- `editor.on("change", (html) => …)` runs after an edit that changes the HTML. `editor.setHtml(html)` replaces the document and its undo history, and is not reported as a change.
- `editor.commands.list()` has every command. `commands.run(name, argument)` returns false when it did not apply, `commands.state(name)` has `enabled` and `active`, and `commands.subscribe(name, callback)` keeps a button in step.
- `table.insert` takes `{ rows, cols, header }`.
- Without a bundler, use an import map that points each specifier at its file under `dist/` (see `exports` in `package.json`).
- The content policy decides what HTML is kept. A server that stores or shows the HTML still has to clean it.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Quick start](https://rathkit.com/docs/rte/quick-start/) · [API reference](https://rathkit.com/docs/rte/api/rte-core/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/) · [Plugins](https://rathkit.com/docs/rte/plugins/) · [Content policy](https://github.com/rathkit/rte/blob/v0.8.0-beta.1/docs/CONTENT-POLICY.md)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.1/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
