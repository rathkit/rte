# @rathkit/rte-jquery

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor for jQuery: `$(el).rteEditor(options)` over the custom element, with `rte:change` events. Works with jQuery 3 and 4.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-jquery](https://rathkit.com/docs/rte/api/rte-jquery/).

## Install

```sh
npm install @rathkit/rte-jquery@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core`, `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import $ from "jquery";
import "@rathkit/rte-element/define";
import { install } from "@rathkit/rte-jquery";

install($);
// in a page with <div id="editor"></div>
$("#editor").rteEditor({ label: "Body", html: "<p>Hello</p>" });
$("#editor").on("rte:change", (event, html) => console.log(html));
$("#editor").rteEditor("html");               // read it; rteEditor("html", "<p>x</p>") replaces it
```

## Using with a coding agent

- Install the four packages in the line above (the element needs `@rathkit/rte-headless`); `jquery` comes from your project. Import `@rathkit/rte-element/define` and call `install($)` once.
- `$(element).rteEditor({ label, html })` creates the editor inside the element; `label` is required.
- `rteEditor("html")` reads the document and `rteEditor("html", value)` replaces it. Changes arrive as `rte:change`, with the HTML as the second argument of the handler.
- `await $(element).rteEditor("editor")` gives the editor, for `commands.run` and `commands.state`. `rteEditor("destroy")` removes it.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [COMMANDS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/COMMANDS.md), [EVENTS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/EVENTS.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
