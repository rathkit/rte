# Rathkit RTE

A rich text editor for the web, built from scratch, with zero runtime dependencies. Use it as a custom element, with the styled interface, with your own toolbar, or from React, Vue, Svelte, Angular and jQuery.

**Status: beta.** `0.8.0-beta.2` of the 28 packages is on npm. It is not for production yet: APIs may still change between releases, and the [known issues](docs/KNOWN-ISSUES.md) say what does not work.

**[Quick start](https://rathkit.com/docs/rte/quick-start/)** · [Playground](https://rathkit.com/kit/rte/playground/) · [What it does](https://rathkit.com/docs/rte/features/) · [Recipes](https://rathkit.com/docs/rte/recipes/) · [API reference](https://rathkit.com/docs/rte/api/) · [Starters](https://rathkit.com/docs/rte/starters/)

## Install

```sh
npm install @rathkit/rte-element@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

All packages are on npm at `0.8.0-beta.2` under `next`. Always install with `@next`: `latest` is not the current release.

```html
<form>
  <rte-toolbar for="body"></rte-toolbar>
  <rte-editor id="body" name="body" label="Body"><p>Hello</p></rte-editor>
</form>
<script type="module">
  import "@rathkit/rte-element/define";
</script>
```

The form sends the document as HTML, under the field's name. This needs a bundler or an import map; the quick start also has a version with one script tag.

## Packages

Each README has an install line, an example and a "Using with a coding agent" section.

| For | Package |
| --- | --- |
| A page or form, as a custom element | [`@rathkit/rte-element`](packages/rte-element/README.md) |
| The styled interface, its themes and icons | [`@rathkit/rte-ui`](packages/rte-ui/README.md), [`rte-themes`](packages/rte-themes/README.md), [`rte-icons`](packages/rte-icons/README.md) |
| The editor with your own controls | [`@rathkit/rte-core`](packages/rte-core/README.md) |
| Your own toolbar markup, with keyboard and screen reader behavior | [`@rathkit/rte-headless`](packages/rte-headless/README.md) |
| A framework | [React](packages/rte-react/README.md), [Vue](packages/rte-vue/README.md), [Svelte](packages/rte-svelte/README.md), [Angular](packages/rte-angular/README.md), [jQuery](packages/rte-jquery/README.md) |
| A Node server for uploads and cleaning stored HTML | [`@rathkit/rte-server`](packages/rte-server/README.md) |
| Moving from another editor in steps | the sixteen `rte-compat-` packages: [docs/COMPAT.md](docs/COMPAT.md) |

"Zero dependencies" is checked, not just claimed: CI fails if a published package has a dependency, a bundled dependency, an install script or a peer dependency that is not optional.

## Using with a coding agent

Give the agent the README of the package in the table above that fits your page, and <https://rathkit.com/llms.txt>.

## Releases and trust

Releases are signed tags, and CI publishes the packages with provenance. [Verify a release](https://rathkit.com/docs/verify/) shows how to check what you installed and which early versions have no provenance. See also the [changelog](CHANGELOG.md), [what is supported](docs/SUPPORT.md) and the [measured sizes and speeds](docs/MEASUREMENTS.md).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup and the rules: work from a fork, signed commits with a DCO sign-off, the [Code of Conduct](CODE_OF_CONDUCT.md) and the [AI policy](AI_POLICY.md). Roles are in [GOVERNANCE.md](GOVERNANCE.md).

One person maintains this project. Issues and [Discord](https://discord.gg/A5VBxgPaex) posts are answered Monday to Friday; weekends are best effort.

## License

[Apache-2.0](LICENSE)
