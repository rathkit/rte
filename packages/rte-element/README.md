# @rathkit/rte-element

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor as custom elements, `<rte-editor>` and `<rte-toolbar>`, for any page or framework: form-associated (it submits its value, resets, restores), with properties, attributes and events.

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

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
