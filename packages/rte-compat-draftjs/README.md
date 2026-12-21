# @rathkit/rte-compat-draftjs

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Draft.js in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Draft.js, and the instance answers Draft.js's methods and events over it, until the page has moved to our own API fully. Written against the Draft.js 0.11 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-draftjs](https://rathkit.com/docs/rte/api/rte-compat-draftjs/).

## Install

```sh
npm install @rathkit/rte-compat-draftjs@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-draftjs";

// What the page gave the `Editor` component.
const draft = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  onChange: (state) => console.log(state.getCurrentContent().getPlainText()),
});

draft.focus();
```

## What it covers

Every setting, method and event in the Draft.js 0.11 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Props:** `placeholder`, `readOnly`, `spellCheck`, `onChange`, `onFocus` and `onBlur` are the same; the editor state's plain text becomes the starting content. The key, paste and drop handlers and the block and style rendering props are refused: they work on Draft's own objects. The rest are accepted with no effect.
- **Methods:** `focus` and `blur`. The state, content, selection, rich-text and modifier functions, and the raw and HTML conversions, are refused: the editor owns the content, so read the HTML from the element's value and change it with our commands.
- **Events:** the change callback receives an object with the current content's plain text, not a state to hand back.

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
