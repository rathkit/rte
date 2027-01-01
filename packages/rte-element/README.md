# @rathkit/rte-element

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor as custom elements, `<rte-editor>` and `<rte-toolbar>`, for any page or framework. In a form it submits its value, resets and restores like any field.

## Install

```sh
npm install @rathkit/rte-element@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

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

- Import `@rathkit/rte-element/define` once.
- `<rte-editor>` needs a `label` attribute; an `aria-label` on the element does not reach the editing surface. It starts with the `value` attribute, else the HTML written inside it.
- In a `<form>` it submits its HTML under its `name`, and `required` blocks an empty submit.
- Read or replace the document with the `value` property (setting it clears the undo history). Listen for `rte-change` (`event.detail.html`).
- `await element.whenReady()` gives the editor, for `commands.run` and `commands.state`.
- `<rte-toolbar for="…">`, with the editor's `id`, is a plain working toolbar. In Vue, bind starting content as `:value.attr`.
- Without a bundler, the import map also needs `@rathkit/rte-core/standard` and `@rathkit/rte-headless`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Element guide](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/ELEMENT.md) · [API reference](https://rathkit.com/docs/rte/api/rte-element/) · [Forms](https://rathkit.com/docs/rte/recipes/forms-and-validation/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
