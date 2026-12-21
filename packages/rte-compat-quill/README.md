# @rathkit/rte-compat-quill

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Quill in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Quill, and the instance answers Quill's methods and events over it, until the page has moved to our own API fully. Written against the Quill 2.0.3 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-quill](https://rathkit.com/docs/rte/api/rte-compat-quill/).

## Install

```sh
npm install @rathkit/rte-compat-quill@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-quill";

// What the page passed to `new Quill(host, options)`.
const quill = compat.mount(document.getElementById("editor"), {
  theme: "snow",
  placeholder: "Write here",
  modules: { toolbar: ["bold", "italic", { list: "ordered" }, "link"] },
});

quill.on("text-change", (delta, oldDelta, source) => console.log(quill.getText()));
quill.setText("Hello");
```

## What it covers

Every setting, method and event in the Quill 2.0.3 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Settings:** `placeholder` and `readOnly` are the same; `theme` and the toolbar module's settings become our toolbar layout (and the selection toolbar for `bubble`); `formats` narrows the toolbar. A custom registry, keyboard bindings, toolbar handlers and clipboard matchers are refused: they need Quill's own objects.
- **Methods:** `getText`, `getLength`, `getContents`, `setContents`, `setText`, `getSemanticHTML`, `format`, `getFormat`, `focus`, `blur`, `enable`, `disable`, `hasFocus`, the history methods and the clipboard module's `dangerouslyPasteHTML` work, for the whole document or the selection. Anything counted in characters (`insertText`, `deleteText`, `formatText`, `getSelection`, …) throws and says what to use instead.
- **Events:** `text-change` (the first argument is the whole new document as a delta, not the change), `selection-change` (on focus and blur) and `editor-change`. Changes made by calling methods on the instance are not sent.
- **Content:** a delta is turned into HTML and back for the formats both editors have; colors, fonts, sizes and embeds other than images are left out.

`mount(host, options, { strict: true })` throws on anything refused or unknown, so a migration can be run until nothing is. The instance's `element` is our `<rte-editor>`, and `whenReady()` gives the editor for the day the page uses our commands.

## Using with a coding agent

- Install the line above, and import `@rathkit/rte-element/define` once (and `@rathkit/rte-ui/element/define` for the styled interface, which wraps the editor when defined).
- `compat.mount(host, quillOptions)` replaces what is in `host` with the editor; with no content in the options, the host's own HTML is the starting content.
- Use the `coverage` property to list what is supported, and `compat.plan(options)` to see what a settings object comes to without building anything.

This is a beta: names and behavior may change between releases. Use only the names found here or in the installed package.

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>.

## License

[Apache-2.0](LICENSE)
