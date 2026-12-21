# @rathkit/rte-compat-jodit

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Jodit in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Jodit, and the instance answers Jodit's methods and events over it, until the page has moved to our own API fully. Written against the Jodit 4.13.9 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-jodit](https://rathkit.com/docs/rte/api/rte-compat-jodit/).

## Install

```sh
npm install @rathkit/rte-compat-jodit@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-jodit";

// What the page gave the editor.
const jodit = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  buttons: "undo,redo,|,bold,italic,|,ul,ol,|,link",
  events: { change: () => console.log("changed") },
});

jodit.setEditorValue("<p>Hello</p>");
console.log(jodit.getEditorValue());
```

## What it covers

Every setting, method and event in the Jodit 4.13.9 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `readonly`, `disabled`, `placeholder`, `showPlaceholder`, `autofocus`, `spellcheck`, `toolbar` (false removes it), `buttons` (as a layout, from a list or a comma-separated string), `toolbarSticky`, `limitChars`, `theme` and the `events` handlers work. Uploader, file browser, plugin and custom button settings are refused; size, language and status bar settings are accepted with no effect. The documentation read did not include the pages of the uploader, file browser, history, dialog and assistant options, so those are listed by group name only.
- **Methods:** `getEditorValue`, `setEditorValue`, `focus`, `setReadOnly`, `getReadOnly`, `setDisabled`, `getDisabled`, `destruct`, `waitForReady` and `execCommand` (formats, lists, indent, rule, history, alignment, colors, block formats, link, image, html) work. The `value` and `text` properties are refused: use the get and set methods. Calls on Jodit's modules, places and ranges are refused.
- **Events:** `afterInit`, `ready` and `change` follow our events. The documentation has no events index, so only the names seen in its examples are listed.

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
