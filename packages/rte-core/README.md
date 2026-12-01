# @rathkit/rte-core

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor itself: the document model, HTML import and export, editing operations, commands and keys, the plugin host, the browser view, and the free plugins (lists, tables, find and replace, word-processor lists, SVG, images). The model does not touch the DOM, so it also runs in Node.

## Install

```sh
npm install @rathkit/rte-core@next
```

No dependencies, and nothing runs when it is installed.

## Entry points

- `@rathkit/rte-core`: model, import and export, engine (no DOM)
- `@rathkit/rte-core/dom`: the browser view (`Editor`)
- `@rathkit/rte-core/standard`: the editor with the free plugins already added (`createEditor`)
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

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
