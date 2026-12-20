# The script-tag build

For a page with no bundler and no import map: one file, one `<script>` tag. `@rathkit/rte-ui` ships `dist/standalone.js`, a classic
script with the editor, the toolbar element and the styled interface in it. It registers `<rte-editor>`, `<rte-toolbar>` and `<rte-ui>`
and needs nothing else to run, offline too.

```html
<link rel="stylesheet" href="https://CDN/@rathkit/rte-ui@VERSION/css/base.css">
<link rel="stylesheet" href="https://CDN/@rathkit/rte-themes@VERSION/css/light.css">

<form method="post">
  <rte-ui theme="light">
    <rte-editor name="body" label="Body"><p>Start here</p></rte-editor>
  </rte-ui>
  <button>Save</button>
</form>

<script src="https://CDN/@rathkit/rte-ui@VERSION/dist/standalone.js"
        integrity="sha384-HASH" crossorigin="anonymous"></script>
```

The element's attributes, events and form behavior are the ones in [ELEMENT.md](ELEMENT.md); the interface's are in [UI.md](UI.md). The two
stylesheets are optional and separate: the editor works without them, unstyled.

## The address

Every public npm CDN serves a package file at `/<package>@<version>/<path>`, so the file is at
`/@rathkit/rte-ui@<version>/dist/standalone.js`. Use an exact version, never a range or the `next` tag: the integrity hash below is for one
version, and a page that follows a tag stops loading the day the file changes. To run without any CDN, copy the file from the package
(`npm pack @rathkit/rte-ui@<version>`) and serve it yourself.

## The integrity hash

Each release has the file's hashes in the same package, `dist/standalone.integrity.json`:

```json
{ "file": "standalone.js", "bytes": 320783, "sha256": "...", "sri": "sha384-..." }
```

`sri` is the value for `integrity`. A page served from another origin than the file also needs `crossorigin="anonymous"`. To check it
yourself:

```sh
curl -s https://CDN/@rathkit/rte-ui@VERSION/dist/standalone.js | openssl dgst -sha384 -binary | openssl base64 -A
```

A browser refuses a script whose bytes do not match the hash, and the elements are then not defined; the page checks in
`tools/browser-checks/standalone.mjs` do that on purpose, in three browsers. The hashes are made when the release is built, so they are
not written in these docs: a copy here would be stale with the next version.

## What it is made from

The file is made at release time by `tools/build-standalone.mjs` with `rathkit-pack` at the version `tools/pack.ref` pins, from the built
`rte-element` and `rte-ui` packages, with everything they import bundled in and the interface's lazy parts (the find bar, dialogs, the
source view) inlined, so it never loads another file. It is minified and has no source map. The same inputs give the same bytes, and the
tool refuses a result that has an `import`, an `export`, an `import()` or a source map comment.

## What it costs

| | gzipped |
| --- | --- |
| `dist/standalone.js` | 95.8 KB, budget 100 KB (the `standalone` entry of `rathkit.budgets` in `packages/rte-ui/package.json`, checked by `pnpm check:size` and `pnpm check:standalone`) |

It carries every standard plugin and the interface, and a bundle cannot drop what is in it. A page that cares about size should install the
packages and let its bundler take only what it uses: the core alone is 32 KB minified and gzipped ([MEASUREMENTS.md](MEASUREMENTS.md)).

## What is checked

- `tools/build-standalone.test.mjs`: the hashes, the refusal of a bundle that is not a standalone script, a changed file, and (with the pinned minifier) the same bytes on every build.
- `tools/browser-checks/standalone.mjs`, in Chromium, Firefox and WebKit with the network off: the record's hash is the file's; a script tag with the wrong hash is refused and defines nothing; with the right one it loads as a classic script, defines the three elements and draws the toolbar; typing works and the form submits the document; nothing is fetched from outside.
- `pnpm check:packages` (with the pinned minifier set, as in CI and a release): the `rte-ui` tarball holds the file and its record, and they match.
