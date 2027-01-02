## 0.8.0-beta.2 (2027-01-02)

Published to the `next` dist-tag only. Two fixes, no breaking changes. Everyone on an earlier version should upgrade.

**Security.** A link to a `javascript:` or `vbscript:` address in a document object (`createEngine({ doc })`, `setDocument`) is now written and drawn as its words, without the address, in HTML, in Markdown and in the editor. This closes the gap the notes of 0.8.0-beta.1 name. Importing HTML or Markdown already refused these addresses. Every other scheme is still the site's choice (`linkSchemes`). Both this and the escaping fixed in 0.8.0-beta.1 are in the security advisory [GHSA-pjqw-4p77-rgrf](https://github.com/rathkit/rte/security/advisories/GHSA-pjqw-4p77-rgrf).

**Interface.** Dialogs open in the middle on a page whose own stylesheet resets margins in an earlier cascade layer; before, they opened in the top left corner. `docs/UI.md` says how to order the layers.

### Fixes

- **core:** write a link that would run code without its address, and center dialogs under a reset ([#218](https://github.com/rathkit/rte/pull/218))

## 0.8.0-beta.1 (2027-01-01)

Published to the `next` dist-tag only. Fixes and documentation; no new features and no breaking changes.

**Security.** Writing a document as HTML now escapes every value in it. Before, list, table, image and heading values were written as they were, so a page that loaded a document object from a source it does not trust (`createEngine({ doc })`, `setDocument`) could write unsafe HTML. Documents made from HTML or by editing were not affected in our tests. Link addresses in a document object are still not checked, so load one only from a source you trust; importing HTML does check them.

**Editor.** Escape leaves full screen wherever the focus is. The Image dialog keeps its Upload tab when a toolbar layout names only the image button. A click on the title of a collapsible section puts the caret there, which Chrome and Safari did not do when the caret was elsewhere.

**Documentation.** Six short guides (`docs/guides`) replace six long documents, the README fits on one screen, and there are five live examples: quick start, toolbar, theming, forms and uploads.

### Fixes

- **core:** escape every value when a document is written as HTML ([#214](https://github.com/rathkit/rte/pull/214))
- **details:** put the caret in a section's summary when it is clicked ([#215](https://github.com/rathkit/rte/pull/215))
- **playground:** name the content field and enlarge the share button target ([#198](https://github.com/rathkit/rte/pull/198))
- **tools:** leave the version out of the API reference pages ([#196](https://github.com/rathkit/rte/pull/196))
- **ui:** let Escape leave full screen wherever the focus is ([#210](https://github.com/rathkit/rte/pull/210))
- **ui:** keep the Image dialog's Upload tab when the toolbar names its items ([#211](https://github.com/rathkit/rte/pull/211))

### Documentation

- point the README at the API reference ([#197](https://github.com/rathkit/rte/pull/197))
- plan which docs move to the site ([#201](https://github.com/rathkit/rte/pull/201))
- remove three documents from before the first release ([#202](https://github.com/rathkit/rte/pull/202))
- describe every command in one place ([#203](https://github.com/rathkit/rte/pull/203))
- add the first live example for the docs site ([#204](https://github.com/rathkit/rte/pull/204))
- shorten the package READMEs ([#205](https://github.com/rathkit/rte/pull/205))
- trim the repeated text in the compat package READMEs ([#207](https://github.com/rathkit/rte/pull/207))
- add live examples for theming and the toolbar ([#209](https://github.com/rathkit/rte/pull/209))
- cut the README to one screen ([#212](https://github.com/rathkit/rte/pull/212))
- add live examples for forms and uploads ([#213](https://github.com/rathkit/rte/pull/213))
- six short guides with tested code, in place of six long documents ([#217](https://github.com/rathkit/rte/pull/217))

### Build

- take the fixes for published advisories in the starters and test apps ([#216](https://github.com/rathkit/rte/pull/216))

### Continuous integration

- add a switch for the organization's own runners ([#199](https://github.com/rathkit/rte/pull/199))
- run every job on GitHub's machines ([#200](https://github.com/rathkit/rte/pull/200))
- use the benchmark that collects the heap before each table scenario ([#206](https://github.com/rathkit/rte/pull/206))
- compare memory with the base's highest reading ([#208](https://github.com/rathkit/rte/pull/208))

## 0.8.0-beta.0 (2026-12-21)

Published to the `next` dist-tag only. The documentation and the promises: every export has a description and an API reference is written from the types (`docs/api`, one page for each package), the plugin API, the options, events, commands, warning codes and style tokens are each marked stable or experimental and held to it by a check against the last release, nine recipes have code a test runs, and the support, deprecation and version policy is written down. One behavior change: using the old `uploadImage` option without `upload` now reports a one-time `deprecated` warning; it still works, and its removal moves from 0.5.0 (which has passed) to 1.0.

### Features

- **core:** list the options, events, commands and tokens a page can rely on ([#192](https://github.com/rathkit/rte/pull/192))
- **tools:** freeze the plugin API and check it against the last release ([#191](https://github.com/rathkit/rte/pull/191))
- **tools:** write the API reference from the types, with examples that run, and describe every export ([#195](https://github.com/rathkit/rte/pull/195))

### Fixes

- **core:** escape a block's direction when it is written into HTML ([8f9470f](https://github.com/rathkit/rte/commit/8f9470f))
- **tools:** leave the compat packages' README examples out of the framework check pages ([#190](https://github.com/rathkit/rte/pull/190))

### Documentation

- add recipes for plugins, toolbars, theming, uploads, CSP, forms, server rendering, accessibility and saving ([#193](https://github.com/rathkit/rte/pull/193))
- **releasing:** write the support, deprecation and version policy ([#194](https://github.com/rathkit/rte/pull/194))

### Build

- move the starters' lockfiles to 0.7.0-beta.2 ([29d1b9f](https://github.com/rathkit/rte/commit/29d1b9f))

## 0.7.0-beta.2 (2026-12-20)

Published to the `next` dist-tag only. No change to the code since 0.7.0-beta.1. This is the first release the workflow stages for the sixteen `rte-compat-*` packages, whose first version was published by hand, so it is the check that their trusted publishers work.

### Documentation

- count 28 packages in the README and the verify guide ([b4c4db5](https://github.com/rathkit/rte/commit/b4c4db5))

## 0.7.0-beta.1 (2026-12-20)

Published to the `next` dist-tag only. The sixteen compatibility packages are renamed with an `rte-` prefix: `rte-compat-core` and `rte-compat-<name>`, so another product's compatibility layer cannot share a name with them. The old names were published for a day (0.7.0-beta.0) and are gone; the other twelve packages are unchanged. Install the new names to move over.

### Internal changes

- prefix the compat packages with rte- ([cbe947a](https://github.com/rathkit/rte/commit/cbe947a))

## 0.7.0-beta.0 (2026-12-20)

Published to the `next` dist-tag only. Compatibility packages for fifteen other editors (`compat-core`, which holds the table format they share, and `compat-<name>` for each), so a page can move to this editor in steps; a script-tag build of the editor with an integrity hash; starters for eleven stacks, including a form a server renders; a playground that keeps its configuration in the link; and a migration guide. There are 28 packages now, sixteen of them new. No breaking changes from 0.6.0-beta.0.

### Features

- rte-migrate, html reader entry, migration guide and plugin guide ([#176](https://github.com/rathkit/rte/pull/176))
- starters for ten stacks, each built and driven in a browser in CI ([#178](https://github.com/rathkit/rte/pull/178))
- add compat-core, the table format and the code the compatibility packages share ([#180](https://github.com/rathkit/rte/pull/180))
- add the compatibility packages for fifteen editors ([#181](https://github.com/rathkit/rte/pull/181))
- add a server-rendered form starter ([#182](https://github.com/rathkit/rte/pull/182))
- add a playground that keeps its configuration in the link ([#183](https://github.com/rathkit/rte/pull/183))
- **ui:** add the script-tag build, one classic script with an integrity hash ([#177](https://github.com/rathkit/rte/pull/177))

### Fixes

- **core:** escape a note id when it is written into HTML ([#174](https://github.com/rathkit/rte/pull/174))

### Documentation

- rte-server is published; escape a block style when exported ([#175](https://github.com/rathkit/rte/pull/175))
- drop an unverified focus claim from the migration checklist ([#179](https://github.com/rathkit/rte/pull/179))
- record the decision not to ship a one-package install ([#184](https://github.com/rathkit/rte/pull/184))
- get the README and the release steps ready for 0.7.0-beta.0 ([#185](https://github.com/rathkit/rte/pull/185))

### Build

- **ssr-apps:** take vite 8.3.8 and css-what 8.1.0 for the published advisories ([#173](https://github.com/rathkit/rte/pull/173))

## 0.6.0-beta.0 (2026-12-18)

Published to the `next` dist-tag only. There is no 0.5.0 release: its work is in this one. Image upload, a faster keystroke in long documents, much less to load before the first paint, and documents of up to 50,000 blocks.

**What could break an upgrade from 0.4.0-beta.3**

- The embeds option `embedSrc` is now `embedFrame`: the plugin builds the embed from the frame's markup (#144).
- Pasting a table into a table is the tables plugin's now, and the table helpers are no longer on `host.ops`. Without the tables plugin, a pasted table is nested in the cell (#143). The tables plugin's budget is 18 KB (was 15).
- A new warning code, `large-document`, is reported once each time a document passes 50,000 blocks. A host that switches over every warning code with no default branch needs the new case.
- Above 200 blocks the editor draws blocks inside groups of about 100 (`data-rte-group`), so host CSS such as `.editor > p` does not match in a long document. Margins do not collapse across a group edge. Select all in such a document is shown with `::highlight(rte-selection)` (in the interface stylesheet); a page without that stylesheet shows no highlight for it.
- The find bar, dialogs, source view, shortcuts, upload list, selection toolbar and context menu are loaded when first used, so the first use of each is asynchronous (a key typed right after Ctrl+F goes to the document until the find bar has loaded).
- The core budget for core plus the browser view is now 66.5 KB (was 67 KB measured with a different method; it is now also held to 41.5 KB minified).

### Features

- **core:** report a document past 50,000 blocks, and record the very large documents figures ([#47](https://github.com/rathkit/rte/issues/47))
- ⚠️  **embeds:** the embeds plugin builds the embed from the frame's markup ([#144](https://github.com/rathkit/rte/pull/144))
- **images:** an upload function that returns the address and the size ([#129](https://github.com/rathkit/rte/pull/129))
- ⚠️  **tables:** pasting a table into a table is the tables plugin's, and the table helpers leave the toolkit ([#143](https://github.com/rathkit/rte/pull/143))
- **ui:** an Upload tab and a drop zone in the Image dialog ([#132](https://github.com/rathkit/rte/pull/132))

### Fixes

- **images:** put an uploaded image where it was dropped or chosen, not where the caret is when it arrives ([#131](https://github.com/rathkit/rte/pull/131))

### Speed

- **core:** build the entity table on first use ([#140](https://github.com/rathkit/rte/pull/140))
- **core:** build the code grammars and read the gesture check on first use ([#146](https://github.com/rathkit/rte/pull/146))
- **core:** look up notes by map, not by scanning, when loading and writing ([#155](https://github.com/rathkit/rte/pull/155))
- **core:** settle a keystroke without going through every footnote ([#157](https://github.com/rathkit/rte/pull/157))
- **core:** write the HTML of a block once, so a change listener does not export the whole document on each keystroke ([#161](https://github.com/rathkit/rte/pull/161))
- **core:** draw a changed block into the element it had, so the browser lays out that block and not the whole page ([#163](https://github.com/rathkit/rte/pull/163))
- **core:** draw only the stretch of blocks an edit changed, and find a block's element without walking the page ([#164](https://github.com/rathkit/rte/pull/164))
- **core:** count each block once however many edits follow, and select all from the document ([#165](https://github.com/rathkit/rte/pull/165))
- **core:** draw a long document in groups of blocks the browser can skip ([7368f1a](https://github.com/rathkit/rte/commit/7368f1a))
- **core:** show select all in a grouped document as a highlight ([#172](https://github.com/rathkit/rte/pull/172))
- **frameworks:** build the server tables and the idle state on first use ([#148](https://github.com/rathkit/rte/pull/148))
- **icons:** import the icons by name so one icon does not carry the table ([#147](https://github.com/rathkit/rte/pull/147))
- **tools:** measure lazy parts and the first paint in the size and tree-shake checks ([#151](https://github.com/rathkit/rte/pull/151))
- **ui:** write out the element's observed attributes so the element entry tree-shakes ([#149](https://github.com/rathkit/rte/pull/149))
- **ui:** stop a cell rule from restyling the whole document on each keystroke ([#152](https://github.com/rathkit/rte/pull/152))
- **ui:** load the find bar on first use ([#153](https://github.com/rathkit/rte/pull/153))
- **ui:** load the dialogs on first use ([#156](https://github.com/rathkit/rte/pull/156))
- **ui:** load the source view, shortcuts and upload list on first use ([#158](https://github.com/rathkit/rte/pull/158))
- **ui:** fetch the selection toolbar and context menu only when asked for ([#160](https://github.com/rathkit/rte/pull/160))
- **vue:** keep the pure-call annotation so the component entry tree-shakes ([3f319b7](https://github.com/rathkit/rte/commit/3f319b7))

### Internal changes

- **core:** share the small repeats in the engine and the importer ([#141](https://github.com/rathkit/rte/pull/141))

### Documentation

- **clipboard:** a photo on Android is pasted with the system's Paste ([#135](https://github.com/rathkit/rte/pull/135))
- **hand-testing:** bring the device, screen reader and paste steps up to date ([#134](https://github.com/rathkit/rte/pull/134))
- **images:** the host contract for image uploads, and close 2.3 ([#133](https://github.com/rathkit/rte/pull/133))
- **perf:** measure the style cost of typing, before and after the cell rule ([#154](https://github.com/rathkit/rte/pull/154))
- **perf:** measure the cost of a keystroke as the document grows, before and after the incremental redraw ([#166](https://github.com/rathkit/rte/pull/166), [#45](https://github.com/rathkit/rte/issues/45))
- **plugins:** give the embeds plugin its measured size ([de4d7e2](https://github.com/rathkit/rte/commit/de4d7e2))
- **roadmap:** 4.16 architecture page is on the site ([#127](https://github.com/rathkit/rte/pull/127), [#97](https://github.com/rathkit/rte/issues/97))
- **support:** record the Android pass of 2026-12-16 ([#136](https://github.com/rathkit/rte/pull/136))

### Build

- let our own packages skip the release-age wait ([#128](https://github.com/rathkit/rte/pull/128))
- **bench:** hold the budgets to both runs of the change ([#137](https://github.com/rathkit/rte/pull/137))
- **bench:** hold a 50,000-paragraph document to load, scroll and typing budgets ([2b17500](https://github.com/rathkit/rte/commit/2b17500))
- **size:** pin the minifier and gate the minified size ([#139](https://github.com/rathkit/rte/pull/139))

### Chores

- **size:** set the budgets after shrinking the core ([#145](https://github.com/rathkit/rte/pull/145), [#46](https://github.com/rathkit/rte/issues/46))

### Tests

- check that the built packages tree-shake ([#142](https://github.com/rathkit/rte/pull/142))
- **browser:** hold the load of a long document to linear growth ([#159](https://github.com/rathkit/rte/pull/159))
- **browser:** hold find, select all, print, undo, tables, footnotes and speed to a 50,000-paragraph document ([bd4cb30](https://github.com/rathkit/rte/commit/bd4cb30))
- **tools:** a loopback upload server for the image upload checks ([#130](https://github.com/rathkit/rte/pull/130))
- **ui:** open every lazy interface part with the network off and state the first-paint budget ([#162](https://github.com/rathkit/rte/pull/162))

### ⚠️  Breaking Changes

- **embeds:** the embeds plugin builds the embed from the frame's markup  ([#144](https://github.com/rathkit/rte/pull/144))
  ImportOptions.embedSrc is now embedFrame and returns an Embed instead of an address. A plugin that called host.importOptions({ embedSrc }) must build the embed itself.
  Signed-off-by: Steven Rathbauer <gh.rathpc@gmail.com>"
  M	docs/EMBEDS.md
  M	packages/rte-core/src/embed.test.ts
  M	packages/rte-core/src/embeds/plugin.ts
  M	packages/rte-core/src/engine.ts
  M	packages/rte-core/src/import.ts
  M	packages/rte-core/src/plugin.ts
  M	tools/size-baseline.json
- **tables:** pasting a table into a table is the tables plugin's, and the table helpers leave the toolkit  ([#143](https://github.com/rathkit/rte/pull/143))
  without the tables plugin, a table pasted into a table is inserted as a table in the cell instead of filling cells, and plain text with tabs pasted into a cell stays text. host.ops no longer has toGrid, fromGrid, inRow, extent, meets, selectedRect, selectedCells, locateCell, sameLine, SIDES, sidesOf, withSides, encodeBase64, decodeBase64 or embedStyle. ContainerKind has a new member, cell.
  Signed-off-by: Steven Rathbauer <gh.rathpc@gmail.com>"
  M	docs/PLUGINS.md
  M	docs/TABLES.md
  M	packages/rte-core/package.json
  M	packages/rte-core/src/behaviors.ts
  M	packages/rte-core/src/dom/view.ts
  M	packages/rte-core/src/edit.ts
  M	packages/rte-core/src/embeds/view.ts
  M	packages/rte-core/src/engine.ts
  M	packages/rte-core/src/ops.ts
  M	packages/rte-core/src/plugin.ts
  M	packages/rte-core/src/plugins-use-host.test.ts
  M	packages/rte-core/src/table-edit.test.ts
  R083	packages/rte-core/src/tablefill.ts	packages/rte-core/src/tables/fill.ts
  M	packages/rte-core/src/tables/plugin.ts
  M	tools/size-baseline.json
  M	tools/treeshake-probes.json

## 0.4.0-beta.3 (2026-12-10)

Published to the `next` dist-tag only. The new embeds plugin (`@rathkit/rte-core/embeds`) is off until a host adds it with a list of providers.

**What could break an upgrade from 0.4.0-beta.2**

- The `Block` type has a new member, `embed`: code that checks every case of it needs the new one. The core budget for core plus the browser view is now 67 KB (was 65).

### Features

- **core:** range decorations ([#114](https://github.com/rathkit/rte/pull/114))
- **core:** upgrade a textarea or an HTML element into the editor ([#115](https://github.com/rathkit/rte/pull/115))
- **core:** inline, single-line and plain-text editing modes ([#116](https://github.com/rathkit/rte/pull/116))
- **core:** suggestion popup for mentions and the like ([#118](https://github.com/rathkit/rte/pull/118))
- **core:** embeds, phase 1: the embed block and an opt-in embeds plugin ([#126](https://github.com/rathkit/rte/pull/126))
- **ui:** configure the toolbar: layout, visibility, one row and sticky ([#117](https://github.com/rathkit/rte/pull/117))
- **ui:** full screen, print styles and a plain-text export ([#119](https://github.com/rathkit/rte/pull/119))

### Fixes

- **core:** show the right content after undo and redo in tables ([#123](https://github.com/rathkit/rte/pull/123))
- **core:** refuse an address scheme split by invisible characters in an SVG value ([#124](https://github.com/rathkit/rte/pull/124))
- **details:** keep the caret when making and removing collapsible sections ([#122](https://github.com/rathkit/rte/pull/122))
- **footnotes:** keep the caret and one notes section when editing footnotes ([#121](https://github.com/rathkit/rte/pull/121))

### Speed

- **core:** mark only long blocks to skip drawing in long documents on WebKit ([#125](https://github.com/rathkit/rte/pull/125))

### Build

- **deps:** move to Nx 24.1.1, which takes the fixed minimatch ([#110](https://github.com/rathkit/rte/pull/110))
- **deps:** override minimatch to the patched 11.0.10 ([#112](https://github.com/rathkit/rte/pull/112))

### Continuous integration

- refuse AI attribution lines ([#111](https://github.com/rathkit/rte/pull/111))

## 0.4.0-beta.2 (2026-12-07)

Published to the `next` dist-tag only. No change to what the packages do. It is the first version of `@rathkit/rte-server` that the release workflow publishes, so the first with a provenance attestation for all twelve packages. The README and the release notes now say that `rte-server` is on npm.

### Build

- **deps:** take the fixed cross-spawn in the Nuxt test app ([#109](https://github.com/rathkit/rte/pull/109)); test app only, nothing ships

## 0.4.0-beta.1 (2026-12-07)

Published to the `next` dist-tag only. This is `0.4.0-beta.0` made again: that version never reached npm (see its entry for what is new in 0.4.0, written below), and the only change since is the release workflow. `@rathkit/rte-server` is not on npm yet: its first version has to be published by hand, so this release has the first eleven packages. The input method pass, the screen reader pass and more real paste captures have not been done and moved to the 0.9.0-beta.0 milestone.

**What could break an upgrade from 0.3.0-beta.1** is listed under `0.4.0-beta.0` below.

### Fixes

- **release:** skip a package that is not on npm yet and stage the rest ([#108](https://github.com/rathkit/rte/pull/108))

## 0.4.0-beta.0 (2026-12-07)

Never published to npm: its publish step staged seven packages and stopped at `@rathkit/rte-server`, which is not on npm yet, so the rest were never staged (a GitHub pre-release only; `0.4.0-beta.1` is the same code with the publish fix). This beta is about content features: image upload with progress, cancel and retry, lazy and fluid images, decorative images and a way to require a description, a highlight mark, optional font family and size marks taken from a list the host gives, and find with wrap-around, search in the selection and accent folding. `@rathkit/rte-server` is new in this release, and `docs/FONTS.md` records how fonts are decided. The input method pass, the screen reader pass and more real paste captures need a device, a screen reader or the owner's applications and did not happen: they moved to the 0.9.0-beta.0 milestone, so the find announcements, the table accessibility and the upload list have not been run with a screen reader. A beta can still change options, output and plugin support.

**What could break an upgrade from 0.3.0-beta.1**

- `<mark>` was read as plain text and is now the `highlight` mark, written back as `<mark>`. `<q>` is now read as its words in typographic quotes.
- An empty `alt` on an image now survives loading and writing as the decorative mark.
- The standard `createEditor` now passes `lazyImages`, `fluidImages` and `requireAlt`, so the HTML it writes for images carries `loading="lazy"`, `decoding="async"` and a fluid style.
- The `Mark` type has three new members (`highlight`, `fontFamily`, `fontSize`): code that checks every case of it needs the new ones.

### Features

- content features for 0.4.0, one dialog behavior, fuzzing and the reference server ([#86](https://github.com/rathkit/rte/pull/86), [#26](https://github.com/rathkit/rte/issues/26), [#28](https://github.com/rathkit/rte/issues/28), [#29](https://github.com/rathkit/rte/issues/29), [#30](https://github.com/rathkit/rte/issues/30), [#32](https://github.com/rathkit/rte/issues/32), [#33](https://github.com/rathkit/rte/issues/33), [#34](https://github.com/rathkit/rte/issues/34), [#38](https://github.com/rathkit/rte/issues/38), [#63](https://github.com/rathkit/rte/issues/63), [#70](https://github.com/rathkit/rte/issues/70))
- **core:** highlight mark from <mark>, and <q> as quoted text ([#35](https://github.com/rathkit/rte/pull/35), [#104](https://github.com/rathkit/rte/pull/104))
- **core:** font family and size from the host's lists, as an opt-in plugin (#25, #31) ([#105](https://github.com/rathkit/rte/pull/105), [#25](https://github.com/rathkit/rte/issues/25), [#31](https://github.com/rathkit/rte/issues/31))
- **find:** wrap-around notice, search in the selection and accent folding ([#101](https://github.com/rathkit/rte/pull/101))
- **images:** lazy and fluid images, decorative images and requireAlt ([#27](https://github.com/rathkit/rte/pull/27), [#102](https://github.com/rathkit/rte/pull/102))
- **images:** upload flow: progress, cancel, retry, and the button and list ([#27](https://github.com/rathkit/rte/pull/27), [#103](https://github.com/rathkit/rte/pull/103))

### Fixes

- **core:** keep table row heights with their rows when a cell above covers an empty row ([#99](https://github.com/rathkit/rte/pull/99))

### Documentation

- make the packages easier to use with a coding agent ([#92](https://github.com/rathkit/rte/pull/92))
- drop the claim that the agent sections replace reading compiled code ([#96](https://github.com/rathkit/rte/pull/96))
- **roadmap:** add 4.16, an architecture page ([#98](https://github.com/rathkit/rte/pull/98))
- **roadmap:** move the device and screen reader passes to a new 0.9.0-beta.0 milestone ([#106](https://github.com/rathkit/rte/pull/106))

### Build

- **deps:** take the fixed glob, minimatch and tar in the Nuxt test app ([#100](https://github.com/rathkit/rte/pull/100))
- **deps:** take the fixed cross-spawn, ws, terser, node-forge and minimatch in the Nuxt test app ([#107](https://github.com/rathkit/rte/pull/107))
- **tools:** let compatibility packages be named under the word check ([#88](https://github.com/rathkit/rte/pull/88), [#61](https://github.com/rathkit/rte/issues/61))
- **tools:** let the history word check skip a known false positive ([#89](https://github.com/rathkit/rte/pull/89))
- **tools:** check README install lines and fix the framework check ([#93](https://github.com/rathkit/rte/pull/93))

### Tests

- add three harder tasks to the fresh-agent test ([#94](https://github.com/rathkit/rte/pull/94))
- type text before the agent test presses the toolbar's Bold button ([#95](https://github.com/rathkit/rte/pull/95))

### Continuous integration

- **bench:** measure document memory over later loads and drop the accepted increase ([#90](https://github.com/rathkit/rte/pull/90), [#87](https://github.com/rathkit/rte/issues/87))

## 0.3.0-beta.1 (2026-11-29)

Published to the `next` dist-tag only. A security release: nothing else changed since 0.3.0-beta.0.

### Security

- A link address starting with a Unicode space (a no-break space, for example) passed the scheme check and was kept as a `javascript:` link, in loading, pasting, Markdown import and the link command. Every earlier published version is affected ([GHSA-9mwr-pxj2-w3h9](https://github.com/rathkit/rte/security/advisories/GHSA-9mwr-pxj2-w3h9)).
- The SVG cleaner kept a `url(` that was never closed, which could refer to another file.

The fix is in `@rathkit/rte-core`, so upgrading it is enough; upgrading every `@rathkit/rte-*` package together is simplest. Content saved by an earlier version stays as it was saved; load it through this version, or filter it, before showing it.

### Fixes

- **core:** check an address after trimming it, so a Unicode space cannot hide its scheme ([6393743](https://github.com/rathkit/rte/commit/6393743))
- **svg:** refuse a url( that is never closed unless it points inside the picture ([3e5312b](https://github.com/rathkit/rte/commit/3e5312b))

## 0.3.0-beta.0 (2026-11-18)

Published to the `next` dist-tag only. This beta is about platforms and accessibility: server rendering of every wrapper, a touch and phone pass (tried by hand on one Android phone), a keyboard, contrast, motion and zoom audit with its checklist in `docs/ACCESSIBILITY.md`, message packs with plural forms and a mirrored right-to-left interface (`docs/LOCALIZATION.md`), a support window with an older-browser CI job and a feature check, a compatibility matrix made from the runs, a source-and-target clipboard matrix (`docs/CLIPBOARD.md`), and 84 more reconstructed paste fixtures. Fixed on the way: pasting into a code block no longer drops the first pasted block, a selection across a horizontal rule no longer leaves the rule behind, Tab can leave a document that ends in a list or table, and a phone keyboard's autocorrect is one undo step. `docs/KNOWN-ISSUES.md` lists what has not been tried and what does not work. A beta can still change options, output and plugin support.

**What could break an upgrade from 0.2.0-beta.0**

- The `warn(message)` option of the headless `createDialog` is replaced by `onWarning(warning)`.
- The message key `status.word` is gone: it is folded into the plural message `status.words`. `find.total` and the `status.*` messages are now plural messages (a string, or an object of plural forms), and the type of `DEFAULT_MESSAGES` values widened to `string | PluralMessage`. A host that reads or replaces these messages by key must handle both shapes.
- After Escape, the next Tab in a list or a table moves the focus out of the editor instead of indenting or moving to the next cell. Any other key in between brings the old behavior back, and `indentOnTab: false` still works.
- Pasting into a code block now puts everything pasted in as plain text, a line for each block, and a link pasted with a host name and no scheme (`www.example.com/a`) now gets `https://`. A blank zero-height table row that a word processor writes after a table is dropped, in loading as well as in paste.
- Deleting or cutting a selection that covers a horizontal rule now removes the rule, and copying one now carries it.

### Features

- localization, clipboard completeness, support window and matrix, more paste fixtures ([#84](https://github.com/rathkit/rte/pull/84), [#20](https://github.com/rathkit/rte/issues/20), [#23](https://github.com/rathkit/rte/issues/23), [#22](https://github.com/rathkit/rte/issues/22))
- the keyboard, contrast, motion and zoom audit, and the faults it found ([#85](https://github.com/rathkit/rte/pull/85), [#19](https://github.com/rathkit/rte/issues/19))
- ⚠️  **headless:** report a dialog with no name on the warning channel ([#81](https://github.com/rathkit/rte/issues/81))
- **release:** ask for the authenticator code once and use it for every approval ([9f873bf](https://github.com/rathkit/rte/commit/9f873bf))

### Fixes

- a suggestion is its own undo step, and a phone keyboard's key press no longer shows the selection bar ([be4b5a9](https://github.com/rathkit/rte/commit/be4b5a9))
- a keyboard's suggestion is one undo step, and a finger letting go of a handle opens no editor menu ([e0132ef](https://github.com/rathkit/rte/commit/e0132ef))
- **angular:** make the editor in the browser only ([ba977f7](https://github.com/rathkit/rte/commit/ba977f7))
- **core:** a finger on a picture no longer brings up the browser's selection menu ([1f1d06b](https://github.com/rathkit/rte/commit/1f1d06b))
- **element:** import the custom elements in Node and make define() do nothing on a server ([6ab01ed](https://github.com/rathkit/rte/commit/6ab01ed))
- **icons:** document the new tableLines icon and record it in the exports snapshot ([f8224cb](https://github.com/rathkit/rte/commit/f8224cb))
- **release:** read the staged list the way npm prints it ([f512784](https://github.com/rathkit/rte/commit/f512784))
- **release:** let the approve script continue a run that stopped half way ([e2123c4](https://github.com/rathkit/rte/commit/e2123c4))
- **release:** keep a stray Enter from stopping an approval ([66ced57](https://github.com/rathkit/rte/commit/66ced57))
- **tools:** the hand-testing log prints one cleaned line at a time ([9a80ad5](https://github.com/rathkit/rte/commit/9a80ad5))
- **tools:** take the line breaks out of the printed hand-testing log by name ([6db3234](https://github.com/rathkit/rte/commit/6db3234))
- **ui:** let the selection toolbar wrap inside the editor ([2ebbb9c](https://github.com/rathkit/rte/commit/2ebbb9c))
- **ui:** touch targets and icons found on a real phone ([a18ce49](https://github.com/rathkit/rte/commit/a18ce49))

### Documentation

- say 0.2.0-beta.0 is on npm and record the first beta in the roadmap ([065fc43](https://github.com/rathkit/rte/commit/065fc43))
- a known-issues page for the first people to try the beta ([9c89e18](https://github.com/rathkit/rte/commit/9c89e18))
- **hand-testing:** add the phone steps and a way to open the demo on a phone ([5508579](https://github.com/rathkit/rte/commit/5508579))
- **hand-testing:** Chrome on Android needs the Nearby devices permission for a local address ([0d9334b](https://github.com/rathkit/rte/commit/0d9334b))
- **measurements:** say which budgets and figures are the first beta's ([abea29e](https://github.com/rathkit/rte/commit/abea29e))
- **roadmap:** tick 5.2, the touch and mobile pass ([#16](https://github.com/rathkit/rte/issues/16))
- **roadmap:** move 5.3, 5.4 and 1.10 to 0.4.0-beta.0, and tick 5.7 ([21ce22f](https://github.com/rathkit/rte/commit/21ce22f))
- **support:** record the framework check on the published 0.2.0-beta.0 packages ([593f989](https://github.com/rathkit/rte/commit/593f989))
- **support:** record the hand test on a phone, what it found and what is still not run ([84c940e](https://github.com/rathkit/rte/commit/84c940e))
- **support:** record the compatibility matrix from the CI run on main ([ab35cba](https://github.com/rathkit/rte/commit/ab35cba))
- **support:** record the framework checks run of 2026-11-18 ([255be9f](https://github.com/rathkit/rte/commit/255be9f))

### Build

- **frameworks:** take the fixes for the advisories in the server-rendering apps ([c0c74a1](https://github.com/rathkit/rte/commit/c0c74a1))
- **release:** check staged packages against the signed checksums and approve them ([74b03da](https://github.com/rathkit/rte/commit/74b03da))

### Tests

- **browser-checks:** wait for the drag guide and the grip instead of reading them once ([715c148](https://github.com/rathkit/rte/commit/715c148))
- **core:** add the other HTML comment end to the error-model fuzz pieces ([46400b4](https://github.com/rathkit/rte/commit/46400b4))
- **frameworks:** render each wrapper on a server with its framework's own renderer ([e5b5212](https://github.com/rathkit/rte/commit/e5b5212))
- **frameworks:** render and hydrate a real Next.js, Nuxt, SvelteKit and Angular app ([#15](https://github.com/rathkit/rte/issues/15))

### Continuous integration

- make the apt mirror resolve and bound the browser install in both browser jobs ([4494116](https://github.com/rathkit/rte/commit/4494116))

### ⚠️  Breaking Changes

- **headless:** report a dialog with no name on the warning channel ([#81](https://github.com/rathkit/rte/issues/81)): the warn(message) option of createDialog is replaced by onWarning(warning).

## 0.2.0-beta.0 (2026-11-06)

Published to the `next` dist-tag only. This is the first beta, and it is about measuring: the benchmark suite and its method now live in their own repository (`rathkit/rte-bench`) and run in a container; CI enforces numeric size and speed budgets against the base commit; there are memory and leak checks, runs at a slower CPU, and a low-memory run. `docs/MEASUREMENTS.md` has the figures and how each was taken. Markdown is now read in time proportional to its length, and its nesting limit follows the content profile. Nothing in this release breaks the API of `0.1.0-alpha.5`, but a beta can still change options, output and plugin support.

### Features

- **tools:** add the benchmark suite and its method ([#9](https://github.com/rathkit/rte/issues/9))
- **tools:** write the budgets for speed, memory and cold start ([#10](https://github.com/rathkit/rte/issues/10))
- **tools:** fail a change that grows a size or slows a command beyond a margin ([#12](https://github.com/rathkit/rte/issues/12))

### Fixes

- **core:** destroy() takes away every plugin, and add the leak test ([#11](https://github.com/rathkit/rte/issues/11))
- **markdown:** read Markdown in time proportional to its length ([9b6295d](https://github.com/rathkit/rte/commit/9b6295d))
- **tools:** leave the first small document out of the memory comparison ([dbae906](https://github.com/rathkit/rte/commit/dbae906))

### Internal changes

- **bench:** the harness moves to rathkit/rte-bench ([b0c5ab7](https://github.com/rathkit/rte/commit/b0c5ab7))

### Documentation

- say alpha.5 is on npm ([3a2f412](https://github.com/rathkit/rte/commit/3a2f412))
- **contributing:** the rule for describing performance ([5197fc8](https://github.com/rathkit/rte/commit/5197fc8))
- **measurements:** republish the figures from the container run ([0ebe0f5](https://github.com/rathkit/rte/commit/0ebe0f5))
- **measurements:** add 6x CPU and low-memory figures, tick 3.5 ([#13](https://github.com/rathkit/rte/issues/13))
- **measurements:** add the Markdown reading figures ([#80](https://github.com/rathkit/rte/issues/80))
- **roadmap:** add 3.13, benchmarks in their own repository ([36cd181](https://github.com/rathkit/rte/commit/36cd181))
- **roadmap:** tick 3.13, benchmarks are in rathkit/rte-bench ([#82](https://github.com/rathkit/rte/issues/82))

### Build

- **release:** accept beta versions and say beta in the package READMEs ([a50b53f](https://github.com/rathkit/rte/commit/a50b53f))

### Continuous integration

- pin every runner image to ubuntu-24.04 ([90aceee](https://github.com/rathkit/rte/commit/90aceee))
- key the browser cache by runner image ([c71fe22](https://github.com/rathkit/rte/commit/c71fe22))
- **bench:** run the gate in the rte-bench container ([f9b5899](https://github.com/rathkit/rte/commit/f9b5899))

## 0.1.0-alpha.5 (2026-11-04)

Published to the `next` dist-tag only. This alpha renames things and tightens how content and problems are handled, so expect to change code that uses earlier alphas.

- **Breaking: the `rk-` prefix is now `rte-`** (elements, attributes, CSS classes and custom properties), custom element classes end in `Element`, and each exported name now comes from one entry point only (`tools/exports.snapshot.txt` lists them).
- **A written content policy** (`docs/CONTENT-POLICY.md`) with `strict`, `standard` and `loose` profiles, limits on nesting depth and input size, and a `content` attribute on the element. Pasting an image with a relative address is refused unless the host opts in with `pasteRelativeImages`.
- **One warning channel**: problems are reported as `{ code, message }` through `onWarning`, and a plugin that fails is isolated and rolled back instead of taking the editor down.
- **Read-only and disabled** are real states, with the right ARIA and focus behavior, and the React, Vue, Svelte, Angular and jQuery wrappers take a `disabled` option.
- A nested list item that holds only a sub-list now shows its bullet.

### Features

- report ready, change, focus, blur and selection the same way everywhere ([#2](https://github.com/rathkit/rte/issues/2))
- add a disabled prop to the framework wrappers and check the sizing handles ([456734d](https://github.com/rathkit/rte/commit/456734d))
- **core:** write down the content policy, bound depth and input size, add profiles ([#6](https://github.com/rathkit/rte/issues/6))
- **core:** report problems on one channel with codes and isolate failing plugins ([#7](https://github.com/rathkit/rte/issues/7))
- **core:** make read-only reachable, add a disabled state, and check every input path ([#8](https://github.com/rathkit/rte/issues/8))
- **element:** choose the content profile with a content attribute ([3613647](https://github.com/rathkit/rte/commit/3613647))
- **tools:** check the public exports of every package against a snapshot ([#1](https://github.com/rathkit/rte/issues/1))

### Fixes

- **core:** read trailing spaces, equals signs and addresses in one pass ([9d946e8](https://github.com/rathkit/rte/commit/9d946e8))
- **core:** end an undo step when the caret moves, give compositions their own step, restore redo caret ([#3](https://github.com/rathkit/rte/issues/3))
- **core:** keep the caret in text next to rules, delete rules first, end a triple click at the block ([#4](https://github.com/rathkit/rte/issues/4))
- **core:** make Enter, Backspace and Delete finish at block edges ([#5](https://github.com/rathkit/rte/issues/5))
- **core:** show the marker on an empty list item that holds a nested list ([1415dfc](https://github.com/rathkit/rte/commit/1415dfc))
- **core:** refuse images with a relative address when pasting ([ecc244b](https://github.com/rathkit/rte/commit/ecc244b))
- **deps:** use patched undici and minimatch in the development tools ([8a616f7](https://github.com/rathkit/rte/commit/8a616f7))
- **deps:** keep minimatch at the version nx can use ([19500d0](https://github.com/rathkit/rte/commit/19500d0))
- **element:** check for an empty value without a backtracking pattern ([532d7f4](https://github.com/rathkit/rte/commit/532d7f4))
- **svg:** refuse a comment nested in a comment ([3bebbbe](https://github.com/rathkit/rte/commit/3bebbbe))
- **svg:** cut comments out until none is left ([bf1dad6](https://github.com/rathkit/rte/commit/bf1dad6))
- **svg:** cut comments out in a bounded number of passes ([4e29dee](https://github.com/rathkit/rte/commit/4e29dee))
- **tools:** read each fixture once and encode every @ in a package url ([97c743c](https://github.com/rathkit/rte/commit/97c743c))

### Internal changes

- ⚠️  export each name from one entry point only ([fffac2a](https://github.com/rathkit/rte/commit/fffac2a))
- ⚠️  name custom element classes with an Element suffix ([457f9fc](https://github.com/rathkit/rte/commit/457f9fc))
- ⚠️  rename the rk- prefix to rte- ([9c46bed](https://github.com/rathkit/rte/commit/9c46bed))

### Documentation

- update the status line for the public alpha ([55138ad](https://github.com/rathkit/rte/commit/55138ad))
- **embeds:** scope embedded pages, videos and media ([85ef0f0](https://github.com/rathkit/rte/commit/85ef0f0))
- **embeds:** record the owner's decisions ([20cf65e](https://github.com/rathkit/rte/commit/20cf65e))
- **packages:** drop the version from the alpha notice in the package READMEs ([521eb60](https://github.com/rathkit/rte/commit/521eb60))
- **readme:** say alpha.4 is on npm and list footnotes and Markdown ([481fb0c](https://github.com/rathkit/rte/commit/481fb0c))
- **roadmap:** draft the road to 1.0 in the shape of the Pack roadmap ([964b6ed](https://github.com/rathkit/rte/commit/964b6ed))
- **roadmap:** link the roadmap items to their issues and project ([7b5436f](https://github.com/rathkit/rte/commit/7b5436f))
- **roadmap:** rte-server is part of 1.0; the project is public ([df158b6](https://github.com/rathkit/rte/commit/df158b6))
- **support:** record the run on the oldest React, Vue and jQuery the wrappers allow ([6b660d2](https://github.com/rathkit/rte/commit/6b660d2))
- **support:** record the Angular 20 and 21 runs ([08f77f1](https://github.com/rathkit/rte/commit/08f77f1))

### Tests

- **core:** keep long runs of one character fast in four places ([33b3e5b](https://github.com/rathkit/rte/commit/33b3e5b))
- **core:** fix test typing so typecheck passes again ([0f33477](https://github.com/rathkit/rte/commit/0f33477))

### Continuous integration

- run the release dry run on every change ([545130d](https://github.com/rathkit/rte/commit/545130d))

### ⚠️  Breaking Changes

- rename the rk- prefix to rte-  ([9c46bed](https://github.com/rathkit/rte/commit/9c46bed))
- name custom element classes with an Element suffix  ([457f9fc](https://github.com/rathkit/rte/commit/457f9fc))
- export each name from one entry point only  ([fffac2a](https://github.com/rathkit/rte/commit/fffac2a))

## 0.1.0-alpha.4 (2026-11-03)

Published to the `next` dist-tag only. Footnotes and Markdown are new, and the interface can now be had as one element.

- **Footnotes are part of the standard editor.** Numbered references with an end list of notes, read and written in HTML (and in Markdown when that plugin is on). Pages built with `createEditor()` or the standard plugins get them; pass `footnotes: false` to leave them out. Pages assembled from single plugins are unchanged.
- **Markdown is opt-in**: `@rathkit/rte-core/markdown` reads and writes it, and can handle paste and copy as Markdown.
- **New plugin hooks**: `view` (a plugin brings its own code for the page) and `normalize` (repair the document after each edit, in the same undo step). Table and image handles moved out of the core into their plugins. The API may still change between alphas.

### Features

- **core:** read and write Markdown, with an opt-in paste plugin ([b981dd2](https://github.com/rathkit/rte/commit/b981dd2))
- **core:** copy hook for plugins, copy as Markdown, and Markdown reference links ([161f6c2](https://github.com/rathkit/rte/commit/161f6c2))
- **core:** list items hold code, quotes, paragraphs and rules after their text ([3968c62](https://github.com/rathkit/rte/commit/3968c62))
- **core:** read and write inline HTML tags for underline, super and subscript in Markdown ([0f3546d](https://github.com/rathkit/rte/commit/0f3546d))
- **footnotes:** add footnotes with numbered references and an end list of notes ([74a801e](https://github.com/rathkit/rte/commit/74a801e))
- **standard:** add footnotes to the standard editor, with footnotes: false to leave them out ([b39deb7](https://github.com/rathkit/rte/commit/b39deb7))
- **ui:** add an optional selection toolbar and context menu ([0345114](https://github.com/rathkit/rte/commit/0345114))
- **ui:** add the rk-ui element for the styled interface ([cb9cf8b](https://github.com/rathkit/rte/commit/cb9cf8b))

### Fixes

- **core:** rename the per-block footnote scan helper ([983794b](https://github.com/rathkit/rte/commit/983794b))
- **ui:** return focus to the editor after a dialog opened from the selection toolbar or context menu ([403e306](https://github.com/rathkit/rte/commit/403e306))

### Internal changes

- **view:** let plugins bring their own page code, moving table and image handles out of the core ([5b7992a](https://github.com/rathkit/rte/commit/5b7992a))

### Documentation

- bring the README up to date with what is on npm ([b2e3ac7](https://github.com/rathkit/rte/commit/b2e3ac7))
- bring the release docs up to date with the first releases ([db12a48](https://github.com/rathkit/rte/commit/db12a48))
- add the hand-testing script for screen readers, input methods and phones ([9e62b95](https://github.com/rathkit/rte/commit/9e62b95))
- **changelog:** say which versions never reached npm ([2720f77](https://github.com/rathkit/rte/commit/2720f77))
- **readiness:** mark the publish checklists as snapshots ([376a081](https://github.com/rathkit/rte/commit/376a081))
- **readiness:** record that @rathkit-pro is claimed and secret scanning is on ([a060e7e](https://github.com/rathkit/rte/commit/a060e7e))

### Tests

- **ui:** check rk-ui from React, Vue and Angular templates ([263573e](https://github.com/rathkit/rte/commit/263573e))
- **ui:** check rk-ui from a Svelte template ([cd6bcdc](https://github.com/rathkit/rte/commit/cd6bcdc))

## 0.1.0-alpha.3 (2026-10-31)

The first version published to npm by the release workflow: staged with provenance and approved by the owner. Use this one.

### Continuous integration

- **release:** give npm a path it will not take for a repository ([3a9f7c8](https://github.com/rathkit/rte/commit/3a9f7c8))

## 0.1.0-alpha.2 (2026-10-31)

Not published to npm: the publish step failed on a file path before anything was staged. A GitHub pre-release only.

### Build

- **release:** sign the release tag and check for the signature ([cd4ac2c](https://github.com/rathkit/rte/commit/cd4ac2c))

## 0.1.0-alpha.1 (2026-10-30)

Not published to npm: its tag was created without a signature, so the publish job was cancelled before anything was staged. A GitHub pre-release only.

### Documentation

- **changelog:** drop a stale gap and note the hand-published first versions ([2448f61](https://github.com/rathkit/rte/commit/2448f61))

### Build

- **release:** sign off the release commit ([6f4ddb2](https://github.com/rathkit/rte/commit/6f4ddb2))

### Continuous integration

- **release:** stage the packages and leave the approval to the owner ([5f7cf76](https://github.com/rathkit/rte/commit/5f7cf76))

## [0.1.0-alpha.0] - 2026-10-30

The first alpha. Published to the `next` dist-tag only, never `latest`. Eleven packages, none with a runtime dependency. It is a first look, not something to build on: the APIs will change. These first versions were published by hand and carry no provenance statement; later releases are published by the release workflow and will.

### Packages

- `@rathkit/rte-core`: the document model, HTML import and export, editing operations, the engine (commands, keys, plugins), the browser view, and the free plugins as entry points (`/lists`, `/tables`, `/find`, `/word`, `/svg`, `/images`, `/standard`).
- `@rathkit/rte-headless`: how a toolbar, menu, dialog, tooltip and announcement behave for keyboard and assistive technology, with no markup or CSS.
- `@rathkit/rte-element`: `<rk-editor>` and `<rk-toolbar>` custom elements.
- `@rathkit/rte-ui`, `@rathkit/rte-themes`, `@rathkit/rte-icons`: the styled interface, four themes and a density setting, and the icon set.
- `@rathkit/rte-react`, `@rathkit/rte-vue`, `@rathkit/rte-svelte`, `@rathkit/rte-angular`, `@rathkit/rte-jquery`: wrappers. The Angular one is a directive, signals and an Angular forms value accessor.

### Editing

- Text: links that can open in a new tab, bold, italic, underline, strikethrough, code, superscript, subscript, text and highlight colors, links, images (resizable by dragging a corner or in a properties dialog, with a description, a position beside text and a caption; by address, paste or drop), special characters, clear formatting.
- Lists: marker style and starting number from a menu, and several paragraphs in one item.
- Tables: move rows and columns (a step, or by dragging a handle), handles for a finger, large tables measured; sort rows by a column (numbers by value, text by language), and drag a row's bottom edge to set its height.
- Typed shortcuts: headings, quotes, code blocks, rules, bold, italic, strike, code spans and web addresses turn into formatting as they are typed (the `autoformat` plugin; each kind can be turned off).
- Blocks: paragraphs, headings, block quotes, code blocks, horizontal rules, alignment, reading direction, indent.
- Lists: bulleted, numbered, definition and task lists with nesting, Tab and Shift+Tab, and typed shortcuts.
- Tables: insert, rows and columns, merge and split cells, header row, column widths (including dragging an edge), cell fill and borders, row heights, Tab between cells.
- Options: placeholder, maximum length, spellcheck, autofocus.
- Find and replace, an HTML source view, word and character counts, undo and redo, keyboard shortcuts list.
- Paste cleaned up from word processors and spreadsheets (80 scrubbed captures are the tests); the spreadsheet style-class case is a paid feature and not included.

### What is checked

Unit tests, 700+ browser checks in Chromium, Firefox and WebKit, an interface audit (names, ids, references, roles), contrast tests for every theme, a check that nothing is stored, no cookie is set and no request is made, size budgets, and a check of what would be published. See `docs/SUPPORT.md` and `docs/MEASUREMENTS.md` for exactly what and how.

### Known gaps

Touch input, real input methods (macOS, Windows) and screen readers have not been tested by hand. See `docs/CONFORMANCE.md` for the list.
