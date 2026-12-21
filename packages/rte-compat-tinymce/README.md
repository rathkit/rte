# @rathkit/rte-compat-tinymce

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off TinyMCE in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to TinyMCE, and the instance answers TinyMCE's methods and events over it, until the page has moved to our own API fully. Written against the TinyMCE 8 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-tinymce](https://rathkit.com/docs/rte/api/rte-compat-tinymce/).

## Install

```sh
npm install @rathkit/rte-compat-tinymce@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-tinymce";

// What the page passed when it started the editor.
const editor = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  toolbar: "undo redo | bold italic | bullist numlist | link",
});

editor.on("Change", () => console.log(editor.getContent()));
editor.execCommand("Bold");
```

## What it covers

Every setting, method and event in the TinyMCE 8 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `placeholder`, `readonly`, `disabled`, `auto_focus` and `toolbar` (as a layout, group by group) work; the menu bar, plugins, skins, paths and filtering options are accepted with no effect. Hooks written against TinyMCE's own objects (`setup`, the schema and valid-elements syntax, custom elements) are refused: bind events after the mount. The documentation read is partial (the pages of each plugin's own options were not read), and the table says so for that part.
- **Methods:** `getContent`, `setContent`, `insertContent`, `execCommand` (formats, colors, alignment, indent, lists, links, rules, block formats, text insertion, undo and redo), `queryCommandState`, `queryCommandSupported`, `focus`, `hasFocus`, `hide`, `show`, `destroy` and the element getters work. The editor's DOM, selection, formatter and undo-manager objects are refused: use the element, the selection and our commands.
- **Events:** `init`, `Change`, `input`, `focus`, `blur` and the selection events follow our events. Browser events (key, mouse, paste, drag) are refused: listen on the instance's `element`.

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
