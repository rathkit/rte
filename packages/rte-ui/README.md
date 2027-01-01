# @rathkit/rte-ui

> **Beta.** Not for production yet: the APIs may still change between releases.

The styled interface: toolbar, menus, dialogs, find bar, status line and tooltips, with an optional selection toolbar and context menu. Change its look with themes, tokens, icons, classes and messages.

## Install

```sh
npm install @rathkit/rte-ui@next @rathkit/rte-core@next @rathkit/rte-headless@next @rathkit/rte-themes@next @rathkit/rte-icons@next
```

## Example

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";
import "@rathkit/rte-ui/base.css";
import "@rathkit/rte-themes/light.css";

const root = document.createElement("div");
document.body.append(root);
const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");

const editor = createEditor({ element: surface, html: "<p>Hello</p>" });
editor.subscribe(() => console.log(editor.getHtml()));
createStandardUi(editor, { root, style: { theme: "light" } });
```

## Using with a coding agent

- Import `base.css` and one theme file. The name in `style.theme` matches the file: `light`, `dark`, `auto` or `high-contrast`.
- Give the editing element an `aria-label`. Read and write content through the editor (`getHtml`, `setHtml`, `on("change", …)`), not the interface.
- For the element version, also install `@rathkit/rte-element@next`, import `@rathkit/rte-element/define` and `@rathkit/rte-ui/element/define`, and wrap `<rte-editor>` in `<rte-ui>`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Quick start](https://rathkit.com/docs/rte/quick-start/) · [API reference](https://rathkit.com/docs/rte/api/rte-ui/) · [Theming](https://rathkit.com/docs/rte/recipes/theming/) · [Your own toolbar](https://rathkit.com/docs/rte/recipes/custom-toolbar/) · [Interface guide](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/UI.md)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
