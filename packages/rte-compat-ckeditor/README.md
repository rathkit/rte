# @rathkit/rte-compat-ckeditor

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off CKEditor 5 in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to CKEditor 5, and the instance answers CKEditor 5's methods and events over it, until the page has moved to our own API fully. Written against the CKEditor 5 API pages of 2026-12 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-ckeditor](https://rathkit.com/docs/rte/api/rte-compat-ckeditor/).

## Install

```sh
npm install @rathkit/rte-compat-ckeditor@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-ckeditor";

// What the page gave the editor's create call.
const ck = compat.mount(document.getElementById("editor"), {
  initialData: "<p>Hello</p>",
  placeholder: "Write here",
  toolbar: ["undo", "redo", "|", "bold", "italic", "|", "link"],
});

ck.execute("bold");
console.log(ck.getData());
```

## What it covers

Every setting, method and event in the CKEditor 5 API pages of 2026-12 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `initialData`, `placeholder`, `label` and `toolbar` (as a layout, group by group) work; options that need CKEditor's own services (collaboration, comments, tracked changes, uploads to its cloud, exports) are refused, and plugin lists, language, license and placement options are accepted with no effect. The nested options are listed for the image, table, heading, link and list settings only: the pages of the other features' settings were not read.
- **Methods:** `getData`, `setData`, `focus`, `destroy`, `enableReadOnlyMode`, `disableReadOnlyMode` and `execute` (formats, links, lists, quote, code block, rule, indent, history, headings, alignment, text) work. The model, view, commands registry and observable methods are refused.
- **Events:** `ready` follows ours. The property-change events are refused: read the state from the element.

`mount(host, options, { strict: true })` throws on anything refused or unknown, so a migration can be run until nothing is. The instance's `element` is our `<rte-editor>`, and `whenReady()` gives the editor for the day the page uses our commands.

## Using with a coding agent

- Install the line above, and import `@rathkit/rte-element/define` once (and `@rathkit/rte-ui/element/define` for the styled interface, which wraps the editor when defined).
- `compat.mount(host, options)` replaces what is in `host` with the editor; with no content in the options, the host's own HTML is the starting content.
- Use the `coverage` property to list what is supported, and `compat.plan(options)` to see what a settings object comes to without building anything.

This is a beta: names and behavior may change between releases. Use only the names found here or in the installed package.

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>.

## License

[Apache-2.0](LICENSE)
