# @rathkit/rte-element

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor as custom elements, `<rte-editor>` and `<rte-toolbar>`, for any page or framework: form-associated (it submits its value, resets, restores), with properties, attributes and events.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-element](https://rathkit.com/docs/rte/api/rte-element/).

## Install

```sh
npm install @rathkit/rte-element@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core`, `@rathkit/rte-headless` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```html
<script type="module">
  import "@rathkit/rte-element/define";
</script>

<form>
  <rte-editor name="body" label="Body"><p>Start here</p></rte-editor>
</form>
<script>
  document.querySelector("rte-editor").addEventListener("rte-change", (e) => console.log(e.detail.html));
</script>
```

## Using with a coding agent

- Install `@rathkit/rte-element@next` with `@rathkit/rte-core@next` and `@rathkit/rte-headless@next`, and import `@rathkit/rte-element/define` once.
- `<rte-editor>` needs a `label` attribute, which names the editing surface (an `aria-label` on the element does not reach it). Its starting content is the `value` attribute, else what is written inside the element.
- In a `<form>` it submits its HTML under its `name`, resets with the form, and blocks an empty submit when `required`.
- Read or replace the document with the `value` property; setting it also clears the undo history. Listen for `rte-change` (`event.detail.html`).
- For commands, wait for `await element.whenReady()`, which gives the editor: `commands.run`, `commands.state` and `commands.subscribe` (names are in the reference below; `commands.list()` lists them).
- `<rte-toolbar for="…">`, with the editor's `id`, is a plain working toolbar. In Vue, bind starting content as `:value.attr`.
- Without a bundler, the import map also needs entries for `@rathkit/rte-core/standard` and `@rathkit/rte-headless`, which this package imports.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [ELEMENT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/ELEMENT.md), [COMMANDS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/COMMANDS.md), [EVENTS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/EVENTS.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
