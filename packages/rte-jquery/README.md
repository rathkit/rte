# @rathkit/rte-jquery

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor for jQuery 3 and 4: `$(el).rteEditor(options)`, with `rte:change` events.

## Install

```sh
npm install @rathkit/rte-jquery@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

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

- `jquery` comes from your project. Import `@rathkit/rte-element/define` and call `install($)` once.
- `$(element).rteEditor({ label, html })` creates the editor inside the element; `label` is required.
- `rteEditor("html")` reads the document, and `rteEditor("html", value)` replaces it.
- `await $(element).rteEditor("editor")` gives the editor, for `commands.run` and `commands.state`. `rteEditor("destroy")` removes it.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[jQuery guide](https://rathkit.com/docs/rte/jquery/) · [API reference](https://rathkit.com/docs/rte/api/rte-jquery/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
