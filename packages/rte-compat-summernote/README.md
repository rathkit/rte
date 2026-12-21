# @rathkit/rte-compat-summernote

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Summernote in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Summernote, and the instance answers Summernote's methods and events over it, until the page has moved to our own API fully. Written against the Summernote 0.9.0 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-summernote](https://rathkit.com/docs/rte/api/rte-compat-summernote/).

## Install

```sh
npm install @rathkit/rte-compat-summernote@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-summernote";

// What the page passed to `$(el).summernote(options)`.
const note = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  toolbar: [["style", ["bold", "italic"]], ["insert", ["link", "picture"]]],
  callbacks: { onChange: (html) => console.log(html) },
});

note.call("code", "<p>Hello</p>");
console.log(note.call("code"));
```

## What it covers

Every setting, method and event in the Summernote 0.9.0 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Settings:** `placeholder`, `focus`, `spellCheck` and `callbacks` are the same; the toolbar becomes our toolbar layout, group by group (buttons we have no item for are left out). Size, popovers, dialogs, shortcuts and language settings are accepted with no effect. Custom buttons, modules and icons are refused: they need the plugin's own objects.
- **Methods:** call them as `note.call("name", ...)`. `code`, `focus`, `enable`, `disable`, `reset`, `isEmpty`, `undo`, `redo`, the text and block formatting commands, lists, alignment, links and `insertImage` work. Fonts, sizes, line heights, the code view and anything on a saved range or a DOM node are refused with what to use instead.
- **Callbacks:** `onChange`, `onFocus`, `onBlur` and `onInit` follow our events. Keyboard, mouse, paste and scroll callbacks are refused: listen on the instance's `element`.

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
