# @rathkit/rte-headless

> **Beta.** Not for production yet: the APIs may still change between releases.

The behavior of a toolbar, menu, dialog and tooltip, for the keyboard and for assistive technology, with no markup or CSS. You draw the elements and this makes them work.

## Install

```sh
npm install @rathkit/rte-headless@next @rathkit/rte-core@next
```

## Example

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createToolbar } from "@rathkit/rte-headless";

const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");
document.body.append(surface);
const editor = createEditor({ element: surface, html: "<p>Hello</p>" });

// Draw the controls yourself and mark each with data-rte-item="<id>"; the toolbar makes them behave.
const bar = document.createElement("div");
const toolbar = createToolbar(editor, { label: "Formatting" });
for (const item of toolbar.items.filter((i) => i.kind === "button" || i.kind === "toggle")) {
  const button = document.createElement("button");
  button.setAttribute("data-rte-item", item.id);
  button.textContent = toolbar.state(item.id).label;
  bar.append(button);
}
document.body.prepend(bar);
toolbar.bind(bar);                            // roving focus, aria-pressed, focus kept in the editor
```

## Using with a coding agent

- `toolbar.items` are the editor's interface items, and `toolbar.state(item.id)` is what to draw for one.
- Mark each control with `data-rte-item="<item id>"`, then call `toolbar.bind(element)`. It handles keyboard focus and the pressed state. An item id is not a command name.
- Without a toolbar, call the editor's commands: `editor.commands.run` and `editor.commands.state`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Your own toolbar](https://rathkit.com/docs/rte/recipes/custom-toolbar/) · [API reference](https://rathkit.com/docs/rte/api/rte-headless/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Headless guide](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/docs/HEADLESS.md)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
