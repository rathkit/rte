# Rathkit RTE

A rich text editor built from scratch, with zero runtime dependencies.

> Built from scratch. Ships with nothing else.

**Status: beta.** `0.8.0-beta.0` of the 28 packages is on npm under the `next` tag. The APIs may still change between releases: the [API reference](https://rathkit.com/docs/rte/api/) says which parts are stable and which are experimental. Do not build on this yet. What does not work and what has not been tried is in [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md).

```sh
npm install @rathkit/rte-core@next
```

Install with `@next`: the `latest` tag is npm's placeholder (`0.0.0-stage`), not a release.

Site: <https://rathkit.com>. Start with the [quick start](https://rathkit.com/docs/rte/quick-start/) or the [RTE overview](https://rathkit.com/docs/rte/); to check what you installed, see [Verify a release](https://rathkit.com/docs/verify/).

## What this is

RTE is a rich text editor for the web. The core is written in TypeScript around a document model that does not touch the DOM, so it can be tested and reasoned about on its own. The framework wrappers and plugins are separate packages under the `@rathkit` npm scope; a reference server package, `rte-server`, covers uploads, link checks and the clean-up of stored HTML.

"Zero dependencies" is enforced, not just claimed. Every published package must have no `dependencies`, `optionalDependencies` or bundled dependencies, no install scripts, and only optional peer dependencies. CI fails if any of that changes.

## What it does today

Text with bold, italic, underline, strikethrough, code, super- and subscript, text and highlight colors, links and images; headings, paragraphs, block quotes, code blocks and rules; bulleted, numbered and definition lists; footnotes with numbered references and an end list of notes; tables with merged cells, column widths and a header row; alignment and reading direction; find and replace; an HTML source view; word and character counts; paste cleaned up from word processors and spreadsheets; Markdown in and out, as an opt-in plugin. Every action is a named command (`docs/COMMANDS.md`), so toolbars, keys and scripts share one path.

## Packages

| Package | State |
| --- | --- |
| `@rathkit/rte-core` | Early. Document model, HTML import and export, editing operations, an engine with named commands, keys and a plugin host, a model-driven browser view, and the free standard plugins (lists, tables, find and replace, word-processor lists, SVG, images) as separate entry points. See `docs/PLUGINS.md` |
| `@rathkit/rte-headless` | Early. How a toolbar behaves for keyboard and assistive technology (roving focus, ARIA state, focus kept in the editor) a live-region announcer, menus, popovers and dialogs, with no markup or CSS |
| `@rathkit/rte-element` | Early. `<rte-editor>` and `<rte-toolbar>` custom elements: form-associated, with properties, attributes and events. See `docs/ELEMENT.md` |
| `@rathkit/rte-ui` | Early. The styled interface: toolbar and link dialog on the headless layer, themeable by preset, tokens, icons, classes and messages, with message packs for other languages and a mirrored right-to-left interface. See `docs/UI.md` and `docs/LOCALIZATION.md` |
| `@rathkit/rte-themes` | Early. Preset themes (light, dark, auto, high contrast) and density as token files, with tests for contrast |
| `@rathkit/rte-icons` | Early. The icon set, one SVG string each |
| `@rathkit/rte-react` | Early. `RteEditor`, `useRteEditor`, and the hooks `useCommand` and `useSelector`, over the headless layer; a component re-renders only when the value it reads changes |
| `@rathkit/rte-vue` | Early. `RteEditor` and the composables `useCommand` and `useSelector`, over the headless layer |
| `@rathkit/rte-svelte` | Early. Stores (`command`, `selector`) and the `use:rteEditor` action. Needs nothing from Svelte itself |
| `@rathkit/rte-angular` | Early. The `rteEditor` directive, signals (`commandState`, `selected`) and an Angular forms value accessor (`@rathkit/rte-angular/forms`). Written in the compiled form, so it needs no Angular compiler |
| `@rathkit/rte-jquery` | Early. `$(el).rteEditor(options)` over the custom element, with `rte:change` events |
| `@rathkit/rte-server` | Early. A reference server on `node:http`: image uploads, link checks that keep to the public network, and the clean-up of an HTML value before it is stored. A reference to build on, not a hosted service. See `docs/SERVER.md` |
| The `rte-compat-` packages | Early, from `0.7.0-beta.0`. A package for each of fifteen other editors (and `rte-compat-core`, which they share) that builds this editor from that editor's settings and answers its methods and events, so a page can move over in steps. Every documented setting, method and event has a row saying what it comes to. See [docs/COMPAT.md](docs/COMPAT.md) |

All 28 are on npm at `0.8.0-beta.0` under `next`. The twelve `rte-*` packages have a provenance attestation from `0.6.0-beta.0`. The first version of each of the sixteen `rte-compat-*` packages, `0.7.0-beta.1`, was published by hand and has none; `rte-server`'s earlier `0.4.0-beta.1` has none either. On the `rte-compat-*` names `latest` is `0.7.0-beta.1`, because npm gives a package's first version that tag.

## Using with a coding agent

Point the agent at the package for your kind of page. Each README has a section with this heading.

| For | Start with |
| --- | --- |
| A plain page, with your own controls | [`@rathkit/rte-core`](packages/rte-core/README.md) |
| A plain page or form, as a custom element | [`@rathkit/rte-element`](packages/rte-element/README.md) |
| The styled interface | [`@rathkit/rte-ui`](packages/rte-ui/README.md) |
| Your own toolbar markup | [`@rathkit/rte-headless`](packages/rte-headless/README.md) |
| React | [`@rathkit/rte-react`](packages/rte-react/README.md) |
| Vue | [`@rathkit/rte-vue`](packages/rte-vue/README.md) |
| Svelte | [`@rathkit/rte-svelte`](packages/rte-svelte/README.md) |
| Angular | [`@rathkit/rte-angular`](packages/rte-angular/README.md) |
| jQuery | [`@rathkit/rte-jquery`](packages/rte-jquery/README.md) |
| A Node server for uploads and cleaning | [`@rathkit/rte-server`](packages/rte-server/README.md) |

## Development

Requires Node 26 and pnpm 12. Use pnpm, not npm.

```sh
pnpm install
pnpm check        # zero-deps check, typecheck, tests
pnpm build        # build every package
pnpm check:size   # gzip budget for built packages (after a build)
```

Individual checks:

```sh
pnpm check:zero-deps
pnpm check:denylist   # needs RATHKIT_DENYLIST; skipped locally if unset, required in CI
pnpm typecheck
pnpm test
```

Real-framework checks live in `tools/framework-checks`, a project of its own with its own lockfile (React, Vue, Svelte, Angular and jQuery, pinned exactly, with the same install rules). Nothing in it is part of the workspace or ships. It needs a browser driver and a bundler binary, so it is run locally, not in CI:

```sh
(cd tools/browser-checks && pnpm install --frozen-lockfile --ignore-scripts)
(cd tools/framework-checks && pnpm install --frozen-lockfile)
RTE_PLAYWRIGHT=tools/browser-checks/node_modules RTE_PACK=<rathkit-pack binary> tools/framework-checks/run.sh
```

The workspace is managed with Nx. The only development tools are `nx`, `typescript` and `@types/node`, pinned to exact versions. Tests use the built-in `node:test` runner on TypeScript files directly, with no test framework. Installs refuse packages published less than three days ago and refuse dependency build scripts unless they are explicitly allowed in `pnpm-workspace.yaml`.

## Releases

A release is a signed tag: the release workflow stages the packages with provenance, the owner approves the npm environment, and then approves the staged publish. `0.1.0-alpha.0` was published by hand, without provenance; `0.1.0-alpha.1` and `0.1.0-alpha.2` are GitHub pre-releases that never reached npm (the changelog says why); `0.1.0-alpha.3` is the first version the workflow published. To install it: `npm install @rathkit/rte-core@next`. How a release is made and verified, and what an alpha or beta promises, is in [`docs/RELEASING.md`](docs/RELEASING.md) and [`docs/VERIFY.md`](docs/VERIFY.md); what is checked, in [`docs/SUPPORT.md`](docs/SUPPORT.md); measured sizes and speeds, in [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md); the changes, in [`CHANGELOG.md`](CHANGELOG.md).

## Repository layout

```
packages/     published packages (one directory each)
tools/        repo checks run locally and in CI
docs/         design notes
```

## Community

Questions and discussion happen on [Discord](https://discord.gg/A5VBxgPaex). It is best-effort and
not a support commitment.

One person maintains this project. Issues and Discord posts are answered Monday to Friday; weekends are best effort.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Everyone works from a fork, every commit is signed and carries a DCO sign-off, and the [Code of Conduct](CODE_OF_CONDUCT.md) and [AI policy](AI_POLICY.md) apply. Roles are in [GOVERNANCE.md](GOVERNANCE.md).

## License

[Apache-2.0](LICENSE)
