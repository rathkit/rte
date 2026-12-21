# @rathkit/rte-ui

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The styled interface: a toolbar, menus, dialogs, find bar, status line and tooltips on the headless layer, with an optional selection toolbar and context menu, themeable by preset, tokens, icons, classes and messages.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-ui](https://rathkit.com/docs/rte/api/rte-ui/).

## Install

```sh
npm install @rathkit/rte-ui@next @rathkit/rte-core@next @rathkit/rte-headless@next @rathkit/rte-themes@next @rathkit/rte-icons@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core`, `@rathkit/rte-headless`, `@rathkit/rte-themes`, `@rathkit/rte-icons` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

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

- Install the five packages in the line above. Import `@rathkit/rte-ui/base.css` and one theme file from `@rathkit/rte-themes`.
- Create the editor with `createEditor`, then call `createStandardUi(editor, { root, style: { theme } })`; the theme name matches the CSS file (`light`, `dark`, `auto`, `high-contrast`).
- Give the editing element an `aria-label`. Read and write content through the editor (`getHtml`, `setHtml`, `on("change", …)`), not through the interface.
- To use it as an element, also install `@rathkit/rte-element@next`, import `@rathkit/rte-element/define` and `@rathkit/rte-ui/element/define`, and wrap `<rte-editor>` in `<rte-ui>`.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [UI.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/UI.md), [LOCALIZATION.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/LOCALIZATION.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
