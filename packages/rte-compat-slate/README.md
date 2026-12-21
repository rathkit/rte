# @rathkit/rte-compat-slate

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Slate in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Slate, and the instance answers Slate's methods and events over it, until the page has moved to our own API fully. Written against the Slate documentation of 2026-12 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-slate](https://rathkit.com/docs/rte/api/rte-compat-slate/).

## Install

```sh
npm install @rathkit/rte-compat-slate@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-slate";

// What the page gave the Slate and Editable components.
const slate = compat.mount(document.getElementById("editor"), {
  value: [{ type: "paragraph", children: [{ text: "Hello" }] }],
  placeholder: "Write here",
  onChange: (value) => console.log(value),
});

// Calls that took the editor take the instance.
slate.Editor.addMark(slate, "bold", true);
slate.HistoryEditor.undo(slate);
```

## What it covers

Every setting, method and event in the Slate documentation of 2026-12 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Props:** `value` (paragraphs, headings, quotes, lists and links with the bold, italic, underline, strikethrough and code marks), `placeholder`, `readOnly`, `onChange` and `onValueChange` work. The rendering props (element, leaf, text, placeholder, decorate) are refused; the rest are accepted with no effect.
- **Methods:** the calls a page makes with its editor object (marks, text and break insertion, undo and redo, focus, blur, the focused and read-only checks, the document's text) work when given the instance. Anything on the document tree, paths, ranges and transforms is refused: use the HTML, the selection and our commands.
- **Events:** the change callbacks receive a value of one paragraph per line, with no marks or elements rebuilt; the selection callback receives null.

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
