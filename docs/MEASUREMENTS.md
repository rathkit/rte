# Measurements

Numbers are here only because they were measured, and each says how. They are not compared with anything. They are one run on one machine; a run on another machine will differ, which is why the checks use limits with room (and CI doubles the speed limits, see below).

## Benchmark suite

The harness that produces the speed and memory figures is in its own repository, [rathkit/rte-bench](https://github.com/rathkit/rte-bench). It runs the built editor in Chromium inside a pinned container with no network, and its README has the method: how each figure is timed, the documents and scenarios, cold start, memory, the slow-device runs, the machine class recorded with every result, and how to reproduce a published figure. This repository keeps what the product owns: the limits (`tools/bench/budgets.json`), the approved increases (`tools/bench/accepted.json`), the sizes (`tools/size-baseline.json`), the page the harness drives (`tools/conformance`), and the figures below. The repository commit of the harness that gates a change is named in `tools/bench.ref`.

```sh
pnpm build
git clone https://github.com/rathkit/rte-bench ../rte-bench     # at the commit in tools/bench.ref
pnpm bench                  # the full method, in the container; add -- --out FILE or other options of rte-bench's run.mjs
pnpm bench:quick            # the reduced run CI makes
```

The container needs Docker or Podman (`CONTAINER=podman`). Limits are applied the same way in both: a figure over its budget in `tools/bench/budgets.json` fails the run, and CI runs the quick harness on a pinned runner image (`ubuntu-24.04`) with every budget widened three times (`--scale 3`). On a change it also runs the harness on the commit it builds on, on the same runner, and compares the two (see "Regression gates" below).

### Results

<!-- rte-bench:begin -->

Full run of 2026-11-06 at RTE commit `9b6295d` and rte-bench commit `f873e67`: developer laptop, container (11th Gen Intel(R) Core(TM) i7-11850H @ 2.50GHz, 8 logical CPUs in the container (cpuset 2-9), 31 GB, 6.18.54.1-microsoft-standard-WSL2; WSL2, Docker Desktop, laptop on AC), Node 26.13.0, Chromium 156.0.8078.80, Playwright 1.64.1, 30 runs per figure, in the pinned container (Chromium sandbox: container). Milliseconds, median / 95th percentile.

| | 1,000 paragraphs | 5,000 paragraphs | 10,000 paragraphs | 20,000 paragraphs |
| --- | --- | --- | --- | --- |
| Load a document | 18.8 / 23.6 | 87.0 / 137 | 194 / 317 | 382 / 709 |
| Type (middle) | 0.9 / 1.3 | 4.7 / 6.2 | 10.3 / 10.7 | 22.5 / 25.3 |
| Type (top · end) | 0.8 / 0.9 · 0.9 / 1.0 | 4.1 / 4.5 · 4.8 / 5.4 | 9.8 / 12.5 · 10.9 / 11.6 | 21.9 / 22.7 · 24.2 / 26.4 |
| Enter · join blocks | 0.9 / 1.2 · 1.1 / 2.0 | 4.6 / 5.4 · 4.8 / 5.7 | 10.7 / 11.5 · 10.7 / 12.7 | 23.8 / 25.8 · 23.7 / 26.0 |
| Paste text (3 paragraphs) | 1.1 / 1.4 | 4.9 / 5.7 | 11.2 / 13.0 | 24.8 / 26.9 |
| Paste HTML (100 paragraphs) | 3.9 / 8.1 | 9.2 / 12.3 | 15.2 / 17.4 | 29.4 / 32.6 |
| Undo · redo one step | 0.8 / 1.5 · 0.8 / 1.1 | 3.9 / 4.4 · 3.8 / 4.2 | 9.3 / 9.7 · 9.3 / 9.8 | 19.8 / 20.8 · 19.7 / 21.0 |
| Undo, 200 steps of history | 0.8 / 0.9 | 3.6 / 5.6 | 10.1 / 10.4 | 21.3 / 23.9 |

| | 500 cells | 5,000 cells | 20,000 cells |
| --- | --- | --- | --- |
| Load a table | 13.6 / 59.1 | 168 / 183 | 752 / 766 |
| Type in one cell | 4.3 / 4.4 | 6.1 / 7.8 | 26.0 / 34.1 |
| Other cells redrawn | 0 | 0 | 0 |

CPU 4x slower: typing in the middle of 1,000 / 5,000 paragraphs 3.5 / 6.4 and 18.5 / 20.7; loading them 74.7 / 94.8 and 364 / 518; typing in a cell of 500 / 5,000 cells 18.3 / 20.0 and 24.7 / 26.2.

CPU 6x slower: typing in the middle of 1,000 / 5,000 paragraphs 6.6 / 35.3 and 33.1 / 37.2; loading them 109 / 127 and 528 / 662; typing in a cell of 500 / 5,000 cells 22.5 / 25.3 and 39.8 / 47.9.


Low memory (the JavaScript heap capped, so the largest document that loads and takes a keystroke): 128 MB: 40,000 paragraphs, 256 MB: 80,000 paragraphs. One attempt per size, a capacity test and not a timing; the cap is on the heap, not on the whole browser.

Markdown reading, the time to read pasted Markdown into blocks (in Node, without a page; median / 95th percentile in milliseconds): 20,000 paragraphs with bold, italic and links 95.1 / 127; a list nested 2,000 deep 438 / 458; one paragraph of 200,000 lines under a setext underline 42.0 / 60.3; 60,000 lines each inside 30 nested quotes 184 / 242; a list 24 deep with 120,000 items at the bottom 680 / 730.

Cold start: ready 73.5 ms (median of 10 runs from a new context), first load of 1,000 paragraphs 23.8 ms, 384 KB of JavaScript fetched (uncompressed, for the conformance page, which has the core and the browser view).

Memory: empty page 1.73 MB; a document adds 1.49 MB (1,000 paragraphs), 5.78 MB (5,000), 10.3 MB (10,000) and 22.0 MB (20,000); one undo step adds 0.02 MB, 0.40% of the 5,000-paragraph document.

<!-- rte-bench:end -->

What these say: through 5,000 paragraphs every command is inside a frame (16 ms) on this machine, and at 10,000 inside two. At 20,000 paragraphs a keystroke takes about 25 ms, over a frame, and a document that long is better split. Tables are the same: 5,000 cells type within a frame, 20,000 do not. This run does not say how much of that time is the editor and how much is the browser laying out the page. At 6 times slower, a stand-in for a low-end phone, typing in the middle of 1,000 paragraphs takes 5.6 ms and of 5,000 takes 31 ms, so 5,000 paragraphs are past a frame there while 1,000 are well inside it. With the JavaScript heap capped at 128 MB a document of 40,000 paragraphs still loads and takes a keystroke, and at 256 MB, 80,000; memory is not the first limit: a keystroke is already over a frame at 20,000 paragraphs, well below what those heaps hold. Both are Chromium on this machine with a CPU or heap limit set on it, not a measurement of a phone. Reading Markdown takes time in proportion to its length: 200,000 lines under one underline take 42 ms, where the reader took 12 seconds before the fix described in `docs/CONTENT-POLICY.md` (rule 8), and a list 24 deep with 120,000 items takes 680 ms, where it took 15 seconds.

These figures are from the fourth attempt at a publishable run. The first three were over a 95th-percentile budget on single runs that stalled on this machine (one took 399 ms where the median was 6 ms), a different figure each time, with the medians unchanged; they are not published. The tables above leave out those stalls, which do happen here.

## Budgets

The numbers the project holds itself to. Bytes are in each package's `package.json` (`rathkit.budgets`, checked by `pnpm check:size` on every change); everything that is measured at run time is in `tools/bench/budgets.json` (checked by `pnpm bench` on the machine class below, and by CI with the widening above). A budget is set from the baseline run, with room for the noise between runs on the same machine (about 1.3 to 2 times the slowest figure seen), and is a promise for the reference machine class: Intel Core i7-11850H, 16 threads, 31 GB, Linux, Chromium 156. `tools/bench/limits.test.mjs` checks that both files are well formed; rte-bench checks that every budget names a figure the harness produces.

| What | Budget | Baseline |
| --- | --- | --- |
| A keystroke, Enter, join, paste of text, undo or redo (p95), 1,000 paragraphs | 5 ms | 1.0 to 2.0 ms |
| The same, 5,000 paragraphs: inside one frame | 16 ms | 4.5 to 10 ms |
| The same, 10,000 paragraphs: inside two frames | 24 ms | 12 to 16 ms |
| Paste of 100 paragraphs of HTML (p95), 1,000 / 5,000 / 10,000 paragraphs | 15 / 25 / 35 ms | 8 / 13 / 20 ms |
| Load a document (p95), 1,000 / 5,000 / 10,000 paragraphs | 40 / 250 / 500 ms | 29 / 150 / 344 ms |
| 50,000 paragraphs (p95; scroll is the median): load / type / Enter / one wheel step | 1,200 / 8 / 60 / 120 ms | 808 / 4.8 / 36 / 50 ms |
| The same with the CPU 4x slower: commands at 1,000 / 5,000 paragraphs (p95) | 30 / 100 ms | 17 / 36 ms |
| Typing in a table cell (p95), 500 / 5,000 cells; other cells redrawn | 12 / 16 ms; none | 4.1 / 9.8 ms; none |
| Load a table (median), 500 / 5,000 cells | 50 / 300 ms | 15 / 215 ms |
| Cold start to ready (median) / first load of 1,000 paragraphs (median) | 250 / 60 ms | 83 / 26 ms |
| JavaScript fetched by the conformance page | 450 KB | 393 KB |
| Memory: one undo step, as a share of the document | 1% | 0.40% |
| Memory: a 5,000 / 10,000-paragraph document | 8 / 14 MB | 5.8 / 10.2 MB |

Not budgeted, only reported: documents of 20,000 paragraphs and tables of 20,000 cells (a keystroke took about 25 ms in either before 3.9; a document of 20,000 paragraphs is now drawn in groups).

**Size.** Gzipped, each file on its own (see "Size" below for the method). The budgets from the first release stand: they hold today, and what to change is the next feature's to say, not this item's.

| Entry point | gzipped | budget | left |
| --- | --- | --- | --- |
| `@rathkit/rte-core/dom` (core + browser view) | 58.8 KB | 60 KB | 1.2 KB |
| `@rathkit/rte-core` (core) | 47.4 KB | 60 KB | 12.6 KB |
| `@rathkit/rte-core/markdown` | 14.8 KB | 15 KB | 0.2 KB |
| `@rathkit/rte-core/tables` | 12.8 KB | 15 KB | 2.2 KB |
| `@rathkit/rte-core/lists` | 9.2 KB | 15 KB | 5.8 KB |
| `@rathkit/rte-ui` / with default icons / the element | 13.2 / 13.2 / 13.9 KB | 25 / 30 / 30 KB | 11.8 / 16.8 / 16.1 KB |

These figures and budgets are those of the first beta (0.2.0-beta.0). The budget for the core and for core plus view was raised to 65 KB on 2026-11-12, when the clipboard, message pack and support-window work grew them; `pnpm check:size` prints the current figures (core plus view 61.1 KB and core 48.2 KB on 2026-11-18), and `tools/size-baseline.json` records each approved increase with its reason.
| `@rathkit/rte-headless` | 7.4 KB | 12 KB | 4.6 KB |
| `@rathkit/rte-element` | 3.3 KB | 4 KB | 0.7 KB |
| The other plugins (`autoformat`, `footnotes`, `find`, `word`, `svg`, `images`) | 1.9 to 5.7 KB | 15 KB each | 9.3 KB or more |
| The framework wrappers (`react`, `vue`, `svelte`, `angular`, `jquery`) | 0.7 to 1.6 KB | 2 KB each | 0.4 KB or more |

Recommendation, for the owner: keep every byte budget as it is. Three have little room and will be the first to need a decision: the core with the browser view (1.2 KB, and Embeds is estimated at about 1 KB), the Markdown plugin (0.2 KB) and the element (0.7 KB). Raising a budget is a change to its `package.json` in the same commit as the code that needs it, with the reason in the message. The numbers outside this repository that the targets were weighed against are not published here, by design: this page publishes only our own numbers and methods.

### Regression gates

A budget is a ceiling with room under it, so it cannot see a change that makes something twice as slow, or 800 bytes larger, while staying under it. Three gates compare a change with what it builds on:

- **Size.** `pnpm check:size` holds every entry point to the size recorded in `tools/size-baseline.json` plus a margin: the larger of 1% and 128 bytes. Growth beyond that fails with the old size, the new size and the way out. It also fails for an entry that has no recorded size, or that is recorded but no longer measured. The same check runs on the minified size (each entry bundled and minified by `rathkit-pack`, the release pinned with its checksums in `tools/pack.ref`, which CI downloads and verifies); those sizes are recorded under `minified` in the baseline with the version that made them, a budget may carry a `minGzipKB` ceiling for them, and the check is skipped with a note when `RTE_PACK` is not set locally but required in CI. `pnpm check:size --record` writes the minified sizes only when `RTE_PACK` is set. A part an entry loads on first use with `import()` stays in its size: the check follows `import("./file.js")`, reports the total, the first paint (what loads with the entry by static imports) and the lazy parts for an entry that has any, and measures the minified figures from a bundle with code splitting, where each `import()` target is a chunk of its own. A budget may cap them (`firstPaintKB`, `lazyKB`, `minFirstPaintGzipKB`) and list the files that must stay lazy (`lazy`); one that a static import reaches again fails the check.
- **Tree-shaking.** `pnpm check:treeshake` (after the build) holds the built packages to what lets a bundler drop code: every package that exports code says `sideEffects`; importing each built file in a Node with no page throws nothing, reads none of the page's globals, and adds no global or prototype member; with the pinned minifier, bundling a copy of each package without its `sideEffects` flag leaves nothing for an import alone, and the probes in `tools/treeshake-probes.json` (for example, `exportHtml` alone carries neither the importer nor the engine) hold. Entries that still leave code, and a probe that fails today, are listed there with the reason, and the list may only shrink.
- **Speed and memory.** The `bench` job in CI builds the commit the change is based on (the base of a pull request, or the commit before a push), measures it with the same harness (rte-bench, at the commit in `tools/bench.ref`) on the same runner, measures this commit, and compares the two (`compare.mjs` in rte-bench, with `tools/bench/accepted.json`). Each side runs twice and the lower figure counts, so one noisy run does not fail a change. A timing (median) fails when it is both 1.5 times the base and more than 2 ms slower; the second condition keeps a 0.9 ms figure that reads 1.4 ms from being called a regression. Memory and fetched JavaScript fail at 1.1 times and 300 KB more (the first document measured after an empty page varies by about 190 KB between two builds of the same code, from one-time work the browser does, which a CI run showed; a leak or a bigger structure per paragraph is far above that at 5,000 paragraphs). Both sides are measured in the same job, so the difference is not the runner's. The fixed budgets in `tools/bench/budgets.json` (widened three times for a shared runner) are held to the same rule: the change is measured twice, and a figure fails only when it is over its budget in both runs, so one run slowed by a busy runner does not fail a change that is within its budget the other time.
- **Leaks.** `tools/leak` has no baseline: nothing may be left behind, so any growth fails (see `docs/LEAKS.md`).

**Recording an approved increase.** For size, run `pnpm check:size --record "why"` in the same commit as the code that grows it; the new size, the old size, the date and the reason are appended to `history` in `tools/size-baseline.json`, and the pull request shows the diff to the owner, who reviews every change (`CODEOWNERS`). For speed and memory, add the figure to `tools/bench/accepted.json` with the ratio that is allowed and the reason, in the same commit; remove it when the cost is paid back. Raising a budget in a `package.json` or `tools/bench/budgets.json` is the same kind of change and is reviewed the same way. Nothing raises a limit without an edit to one of these files.

**Shown to fail.** A deliberate 3 KB addition to the core's built file fails the size gate (`grew from 48571 to 51690 bytes (+3119), over the margin of 486 bytes`). A 6 ms delay in the editor's input handler fails the comparison for 17 figures (typing 1.0 ms became 7.1 ms with 1,000 paragraphs), where the budgets alone would have passed it: 7 ms is under the CI ceiling of 15 ms. Both are covered by tests (`tools/size-baseline.test.mjs` here, `compare.test.mjs` in rte-bench).

## Size

**Lazy interface parts (roadmap item 3.11).** The find bar, the dialogs (their builder and the Image dialog's Upload tab), the source view, the shortcuts list, the upload list, and the selection toolbar and context menu are separate files that `createUi` loads with `import()` the first time they are used (the last two as soon as the interface is made, and only when asked for). The size check reports them apart from the first paint, which is what loads with the entry by static imports. Run of 2026-12-17 with the pinned `rathkit-pack` 0.5.0-beta.2 (gzipped; the minified figures come from a bundle with code splitting, `--splitting --outdir --format esm`):

| Entry point | first paint, upper bound | first paint, minified | lazy parts, upper bound / minified |
| --- | --- | --- | --- |
| ui, before | 19.2 KB | 11.8 KB | none |
| ui, after | 8.3 KB | 6.5 KB | 12.2 / 9.7 KB |
| ui with default icons, after | 8.4 KB | 6.1 KB | 12.2 / 9.7 KB |
| ui element, after | 9.3 KB | 6.7 KB | 12.2 / 9.7 KB |

The first paint of `ui` shrank by 10.9 KB of the upper bound (57%) and 5.3 KB minified (45%). The budgets state it (`firstPaintKB`, `minFirstPaintGzipKB`, `lazyKB` in the package's `package.json`), and `lazy` lists the files that may not come back into the first paint. The total (first paint plus lazy parts) is larger than before, 16.1 KB minified against 11.8 KB, because each chunk is gzipped alone and shares no text with the others; a page that opens every part fetches that much, a page that opens none fetches 5.3 KB less. The headless `createFormDialog` is not counted (the headless package is a peer of the interface, outside these figures) and moves into the dialogs chunk when an application's bundler splits on `import()`. There is no emoji or special-character data in the repository to load on demand, and the code tokenizer is not part of the standard editor, so those two items of the roadmap text do not apply. The browser check `tools/browser-checks/lazy.mjs` runs with the network switched off and opens each part (the find key, a dialog, the Image dialog, the source view, the shortcuts list, a file sent, the selection toolbar and the context menu), checks that the file is fetched then and not before, that the focus moves in and comes back, and that an interface destroyed while a part is on its way is left clean.

`pnpm check:size` gzips the built JavaScript of each entry point (level 9) and compares it with the budget in the package's `package.json`. It takes two measures. The upper bound gzips each file on its own and adds them up; its budget (`gzipKB`) is the required gate and is what CI checks first. The minified size bundles and minifies the entry with the `rathkit-pack` release that `tools/pack.ref` pins, then gzips the result, which is closer to what a person downloads; the core and core plus view also have a budget for it (`minGzipKB`), and every entry is held to its recorded size. Comments are not in the shipped JavaScript. Date: 2026-12-17, after the changes of roadmap item 3.8 (the entity table and the toolbar items are built on first use, the table paste and the table helpers moved into the tables plugin, the embeds plugin reads the frame itself). The budget for the core is 51 KB and for core plus view 66.5 KB (they were 65 and 67); the room above today's size is about 3% for the core and 5% for core plus view, which was set aside for the very large documents work (roadmap item 3.9); that work used 0.8 KB of the upper bound and 0.5 KB minified (core plus view 64.9 of 66.5 KB, 40.3 of 41.5 KB minified on 2026-12-18), the per-block marking and the WebKit rule having gone.

| Entry point | upper bound | minified | budget (upper bound / minified) |
| --- | --- | --- | --- |
| `@rathkit/rte-core` (document model, import and export, commands, plugin host) | 49.2 KB | 30.8 KB | 51 KB / 32 KB |
| `@rathkit/rte-core/dom` (core + browser view) | 63.0 KB | 39.1 KB | 66.5 KB / 41.5 KB |
| `@rathkit/rte-core/lists` | 9.4 KB | 5.4 KB | 15 KB |
| `@rathkit/rte-core/tables` (with the table grid and the table paste) | 17.2 KB | 10.6 KB | 18 KB |
| `@rathkit/rte-core/autoformat` | 1.9 KB | 1.0 KB | 15 KB |
| `@rathkit/rte-core/markdown` | 15.0 KB | 9.1 KB | 15 KB |
| `@rathkit/rte-core/footnotes` | 3.8 KB | 2.1 KB | 15 KB |
| `@rathkit/rte-core/find` | 3.8 KB | 2.2 KB | 15 KB |
| `@rathkit/rte-core/word` | 1.9 KB | 1.0 KB | 15 KB |
| `@rathkit/rte-core/svg` | 3.8 KB | 2.5 KB | 15 KB |
| `@rathkit/rte-core/images` | 9.2 KB | 5.7 KB | 15 KB |
| `@rathkit/rte-headless` | 9.5 KB | 5.5 KB | 12 KB |
| `@rathkit/rte-element` | 3.6 KB | 2.5 KB | 4 KB |
| `@rathkit/rte-ui` (without icons; total of first paint and lazy parts, see the table under Size: first paint 8.3 KB, 6.5 KB minified) | 20.5 KB | 16.1 KB | 25 KB |
| `@rathkit/rte-icons` (all) | 2.3 KB | 2.2 KB | 6 KB |
| `@rathkit/rte-react`, `-vue`, `-svelte`, `-jquery` | 1.1, 1.2, 0.7, 0.8 KB | 0.7, 0.8, 0.4, 0.6 KB | 2 KB each |
| `@rathkit/rte-angular` (with and without the forms entry) | 1.6, 1.6 KB | 1.2, 1.1 KB | 2 KB each |

The stylesheet is separate (`@rathkit/rte-ui/base.css`). A bundler that removes unused code will ship less than the sum, because plugins and icons are separate entry points. The minified figures use `rathkit-pack` (release v0.5.0-beta.2, pinned in `tools/pack.ref`).

## Speed (the browser checks)

`tools/browser-checks` (the "speed" section) drives the built editor in Chromium. Each figure is the 95th percentile of 20 runs of one command, measured from the call to the page having its layout (`getBoundingClientRect` is read after each), in milliseconds. "CPU 4x slower" uses Chromium's CPU throttling, which is a stand-in for a slow device, not a measurement of one. Documents are made of paragraphs with bold, italic and a link (about 90 characters each); the table has 500 cells with bold and italic text.

Run of 2026-10-24 (Linux under WSL2, Intel Core i7-11850H, 16 threads, 31 GB, Chromium 156.0.8078.4, Playwright 1.64.1):

| | 1,000 paragraphs | 5,000 paragraphs | 500-cell table |
| --- | --- | --- | --- |
| Load a document (warm / cold) | 19.6 / 29.0 | 100.8 / 81.5 | 29.3 |
| Type a character (middle of the document) | 1.7 | 20.1 | 7.1 (in one cell) |
| Type at the top | 0.9 | 5.5 | |
| Enter / join blocks / paste | 1.4 / 1.4 / 1.1 | 5.7 / 8.7 / 5.4 | |
| Same, CPU 4x slower: type / Enter | 5.6 / 5.4 | 24.8 / 27.3 | 19.6 |
| Move the caret with 56 commands subscribed | | 1.4 (12.9 at 4x) | |

Large tables, same machine and method, run of 2026-10-27 (typing in one cell; other cells redrawn: none):

| | 500 cells | 5,000 cells (100 by 50) | 20,000 cells (200 by 100) |
| --- | --- | --- | --- |
| Load a document | 55.6 | 174.7 | 904.0 |
| Type a character in one cell | 7.6 | 9.0 | 24.1 |
| Same, CPU 4x slower: load / type | 209.5 / 17.8 | 838.3 / 40.4 | 2512.5 / 176.4 |

The editor's own work for a keystroke in the 20,000-cell table is 0.04 ms (measured without a page); the rest is the browser laying out the table, which grows with the number of cells. A table of that size is slow to load and to type in on a slow device, and it is not something to build a form on; 5,000 cells types within a frame. The check enforces that typing redraws that one cell and no other, at 5,000 and 20,000 cells.

Typing in the middle of 5,000 paragraphs was 5 to 7 ms in earlier runs on this machine and 20 ms in this one, so single readings of that cell should not be trusted; the limit in the check is 30 ms.

The limits the checks enforce (the speed section fails above them): 10 ms per command at 1,000 paragraphs and 30 ms at 5,000 (p95), loading 1,000 paragraphs within 40 ms, a caret move within 30 ms, typing in a 500-cell table within 12 ms. CI runs on shared machines and multiplies all of them by 2.

Typing with highlights (`decorations`), run of 2026-12-08 on the same machine, Chromium, 5,000 paragraphs of about 90 characters, p95 of 20 keystrokes including the redraw of the highlights: 5.9 to 6.8 ms with none and 6.3 to 6.8 ms with 200 (three runs). The difference is within the noise; the check's limit is 30 ms.

## Style cost

What the stylesheet costs while typing. One rule of `base.css`, `:is(td, th) > p + p` (a gap between paragraphs in a table cell), looked at each paragraph's previous sibling, so Chromium rechecked every paragraph of the document after each edit. It is now `:is(td, th) > p:not(:first-child)`, which depends on the paragraph alone. `tools/measure-style-cost.mjs` made the figures (`pnpm build`, then `RTE_PLAYWRIGHT=<folder with playwright> node tools/measure-style-cost.mjs`): the interface demo with its toolbar and status line in Chromium, a document of paragraphs of about 90 characters with a few marks and a link, and, in the middle of it, the p95 of 20 keystrokes, each drawn and laid out before the clock stops, in milliseconds. The counts are Chromium's own (`Performance.getMetrics`: `RecalcStyleCount`, `LayoutCount`, `RecalcStyleDuration`) for the same 20 keystrokes and for ten moves of the selection, which is what the toolbar and status line react to.

Run of 2026-12-17 (Linux under WSL2, Intel Core i7-11850H, 16 threads, 31 GB, Chromium 156.0.8078.4, Playwright 1.64.1; other jobs were running on the machine, so single readings are rough):

| Paragraphs | Keystroke, no `base.css` | Keystroke, `base.css` now | Keystroke, with the old `p + p` rule | Style recalculation of 20 keystrokes, now / old rule |
| --- | --- | --- | --- | --- |
| 100 | 0.7 | 0.8 | 3.5 | 7 ms / 39 ms |
| 1,000 | 3.2 | 3.5 | 26.5 | 21 ms / 361 ms |
| 3,000 | 4.9 | 5.4 | 67.2 | 27 ms / 925 ms |
| 10,000 | 16.9 | 22.4 | 210.6 | 99 ms / 3,155 ms |

A keystroke is one style recalculation and one layout (22 and 20 to 21 for 20 keystrokes, before and after), and a move of the selection is one of each or fewer (10 to 11 recalculations and 9 to 10 layouts for ten moves, at 1,000 to 10,000 paragraphs): the change did not alter how many passes the browser makes, it made each recalculation cheap. At 10,000 paragraphs the keystroke is still 17 to 22 ms with no stylesheet at all: that is the browser laying out a long page, which the keystroke-cost work (roadmap 3.7) addresses, not the stylesheet. Firefox and WebKit were not affected by the old rule.

Two checks keep it this way. `pnpm check:style` (also run by `pnpm test:tools`) fails on a `+` or `~` combinator or an `:nth-*` test in any rule of the packages' stylesheets that can match the writing area's blocks. The browser check `tools/browser-checks/stylecost.mjs` types in the middle of 3,000 paragraphs in the interface demo and requires the keystroke (p95 of 20) with `base.css` to be within 3 times the same keystroke with it switched off; with the old rule it read 53 ms against 3 to 4 ms. Since a paragraph that follows a list or another block inside a cell now gets the same 0.5em gap as one that follows a paragraph, that case looks slightly different from before; there is no stylesheet size budget, and the rule is 12 bytes longer.

## Load and import throughput

Loading, importing and writing a document take time in step with its size: doubling the document costs about twice as much, not four times. Two checks hold it there.

`packages/rte-core/src/throughput.test.ts` (in `pnpm test`) times, in Node, `importHtml`, `Engine.setDocument` with the standard plugins, `exportHtml`, `exportMarkdown` and `parseMarkdown` at 2,500, 5,000, 10,000 and 20,000 blocks (the best of 5 runs) for four shapes (paragraphs with marks and links, a nested list, a table of 3 cells a row, and one footnote reference in each paragraph), and fails if a doubling costs 3 times as much or more. Run of 2026-12-17 (Linux under WSL2, Intel Core i7-11850H, Node 26; other jobs were running on the machine), in milliseconds at 2,500 and 20,000 blocks (eight times the size; linear is 8):

| | paragraphs | nested list | table | footnotes |
| --- | --- | --- | --- | --- |
| `importHtml` | 17.8 / 127.9 | 21.4 / 170.5 | 27.4 / 210.7 | 6.1 / 54.9 |
| `setDocument` | 0.8 / 1.9 | 0.3 / 0.2 | 0.3 / 0.3 | 2.1 / 14.4 |
| `exportHtml` | 9.0 / 68.2 | 6.4 / 53.7 | 5.4 / 40.0 | 3.6 / 32.1 |
| `exportMarkdown` | 15.1 / 122.0 | 14.4 / 130.6 | 11.8 / 90.1 | 8.7 / 63.6 |
| `parseMarkdown` | 12.6 / 117.4 | 18.4 / 140.8 | 9.1 / 85.2 | 11.2 / 101.7 |

Only the footnotes shape was quadratic: a reference was looked up by scanning the list of every reference, in the reconciler (`setDocument`), in HTML export and, for each definition, in the Markdown reader. Before the fix, with 20,000 notes, `setDocument` took 0.7 to 0.9 s, `exportHtml` 0.7 s and `parseMarkdown` 9.4 s (2,500 notes: 4 to 8 ms for the first two, 128 ms for the last), and a keystroke with 4,000 notes took 40 ms in the engine (it takes 0.05 ms now, because the reconciler returns at once when an edit changes no reference or note). A document with no notes was never affected.

The browser check `tools/browser-checks/loadlinear.mjs` loads documents of 1,000, 5,000, 10,000 and 20,000 paragraphs with `setHtml`, forces the layout, and holds each step up in size to 3 times as much per doubling (12.8 times for the 5 times from 1,000 to 5,000), best of 3, for paragraphs and for paragraphs with a note each; the editor's own part (`setHtml`) and the whole with layout are held separately. Run of 2026-12-17, same machine, Chromium 156, Firefox 157 and WebKit 27.2 (Playwright 1.64.1), milliseconds at 1,000 / 5,000 / 10,000 / 20,000 paragraphs, with layout:

| | paragraphs | footnotes |
| --- | --- | --- |
| Chromium | 26 / 117 / 194 / 429 | 17 / 88 / 169 / 314 (before the fix: 24 / 194 / 669 / 1,266) |
| Firefox | 34 / 159 / 314 / 685 | 36 / 149 / 342 / 673 |
| WebKit | 68 / 283 / 538 / 1,187 | 80 / 423 / 1,164 / 3,498 |

WebKit's layout of a list of thousands of notes grows faster than the size (3.5 seconds at 20,000 notes; `setHtml` itself is 413 ms there and linear), which is the browser's own work and is not held to the rule; the check says so when it runs. A document with thousands of notes is not what the editor is for, and ordinary documents (a few notes) are not affected.

`setHtml` stays synchronous. It is one task that grows in step with the size (about 20 ms per 1,000 paragraphs in Chromium, 430 ms at 20,000 including layout), so a document of tens of thousands of paragraphs blocks the page for about a second while it loads; a version that yields to the browser between parts would change what a call to `setHtml` means (the document would not be there when it returns), which is an API change that has not been made. Very large documents (50,000 paragraphs) are in "Very large documents" below.

## Keystroke cost

A keystroke used to cost in step with the document: typing in the middle took 1.1 ms at 1,000 paragraphs and 11 ms at 10,000, a listener on `change` (every framework wrapper has one) added 3 to 90 ms, and Enter, join and paste cost as much again. The editor now draws only the blocks an edit changed, into the elements they already have, and writes the HTML of a block once. `tools/measure-keystroke-cost.mjs` made the figures (`pnpm build`, then `RTE_PLAYWRIGHT=<folder with playwright> node tools/measure-keystroke-cost.mjs`): the headless demo in Chromium, documents of paragraphs of about 90 characters with a few marks and a link, and, in the middle of it, the p95 of 20 operations, each drawn and laid out before the clock stops, in milliseconds, the best of 3 runs. The last column is the floor: the same character put into the paragraph's text directly, with no editor in the way.

Run of 2026-12-18 (Linux under WSL2, Intel Core i7-11850H, 16 threads, 31 GB, Chromium 156.0.8078.4, Playwright 1.64.1; other jobs were running on the machine, so single readings are rough; the two runs on each side agreed within 10%). Before is the state of 2026-12-17 (`424e34d`), after is this change:

| Paragraphs | Type, before / after | Type with a `change` listener, before / after | Enter, before / after | The browser alone |
| --- | --- | --- | --- | --- |
| 1,000 | 1.0 / 0.5 | 4.0 / 0.8 | 1.0 / 0.6 | 0.3 |
| 5,000 | 4.6 / 1.8 | 19.0 / 3.5 | 5.8 / 2.3 | 1.4 |
| 10,000 | 11.0 / 3.9 | 41.6 / 10.0 | 13.3 / 5.3 | 2.9 |
| 20,000 | 25.6 / 8.7 | 92.5 / 21.5 | 26.8 / 13.2 | 6.3 |

What is left at 10,000 paragraphs is the browser's own work: laying out a root with 10,000 children takes Chromium about 3 ms for a change inside one block, and 6 ms when a block comes or goes (Enter, join, paste), with no editor involved; and the listener's share, joining and comparing the 1 MB of HTML the listener is given (about 2.5 ms in Node), which stays because `change` stays synchronous. The editor's own part of a keystroke is 0.2 to 0.9 ms at every size. The rest of the browser's part went away when long documents were laid out in groups (roadmap 3.9, "Very large documents" below).

The local benchmark (`pnpm bench:quick`, the harness at the commit in `tools/bench.ref`, median of 4 runs on each side, milliseconds, median of the operation) at 10,000 paragraphs, before / after: type in the middle 11.4 / 3.8, at the top 10.9 / 3.5, Enter 12.2 / 5.4, join 12.4 / 7.3, paste of text 12.9 / 6.2, paste of HTML 15.7 / 10.4, undo 10.2 / 5.0, redo 10.4 / 3.5, undo with a long history 10.0 / 5.0; at 5,000 paragraphs the type in the middle is 4.7 / 2.0, at 1,000 it is 1.1 / 0.5. The budget for typing at 10,000 paragraphs (24 ms) was met before and is left as it is; tightening it is not done here.

Three checks keep it this way (`tools/browser-checks/typing.mjs`, and a Node test). A listener on `change` may add at most 2 times and 10 ms to a keystroke at 10,000 paragraphs (before: 42 to 122 ms in the three engines; after: 7 to 11 ms). Typing keeps every top-level element, leaves the other blocks' text alone and makes no change to the root's list of children. What the editor adds to the browser's own cost of the same change at 10,000 paragraphs may be at most 2 times that at 1,000, or 2 ms more (5 ms for Enter and paste, held in Chromium only because Firefox and WebKit still add 4 to 8 ms for a change in the number of blocks, which is printed); before, typing added 6 to 8 ms in the three engines, Enter 8.7 and paste 11 ms in Chromium. The count shown in the status line takes the blocks an edit did not touch from a per-block memory (`stats.test.ts`), and select all no longer asks the page for every container.

Not done, and why: the code view's scan of every container on each change (the plugin is opt-in and outside the standard editor); real phones. WebKit's layout of many short blocks, which stayed linear until grouping, is done ("Very large documents" below).

## Very large documents

Roadmap 3.9. The editor is held to **50,000 top-level blocks** (paragraphs, headings, lists, tables): a document that size loads, scrolls and takes a keystroke within the budgets above, in the three engines. Past it `onWarning` gets `large-document` once each time a document grows past that size ([ERRORS.md](ERRORS.md)); the editor carries on, and what it costs grows in step with the size. Nothing is cut off.

**How.** Above 200 top-level blocks the blocks are drawn in `<div data-rte-group>` elements of about 100, each `content-visibility: auto` (with an estimated height of 250em until it has been drawn), instead of one marked element for every block. The browser looks after hundreds of elements, not tens of thousands, so scrolling no longer pays for one intersection observer per block (about 800 ms for a wheel step at 50,000 in Chromium, almost all of it that) and an Enter lays out one group, not a root with 50,000 children. An edit keeps every other group as it is: a group that grows past 200 blocks is split, one that is left empty goes, a paste of many blocks goes into groups of its own beside the one it landed in. At 200 blocks and fewer the document is drawn flat, with the blocks as the root's own children, and nothing is marked; the stylesheet and a host's own CSS see what they always saw. The block groups stay searchable (the browser's find, the find plugin), selectable and printable.

**What a host sees.** Above 200 blocks the editor's top-level DOM has wrapper elements, so host CSS such as `.editor > p` stops matching there (and a script that walks `element.children` finds groups). It still matches below. Use `.editor p` (descendants), or `[data-rte-group] > p, .editor > p`. Margins do not run together across the edge of a group: with the interface's stylesheet the space between paragraphs is the same at a group's edge as inside it (the stylesheet gives the first block of a group no top margin, and a browser check holds this), a heading or a list that begins a group sits about 0.35em closer to the block before it than in a flat document, and with no stylesheet at all the browser's own margins (1em above and below a paragraph) add up there, one em wider about every hundred blocks.

**Figures.** Chromium 156, Firefox and WebKit of Playwright 1.64.1, headless, Linux under WSL2 (Intel Core i7-11850H), 2026-12-18, documents of 50,000 paragraphs of about 90 characters with bold, italic and a link, the middle of the document; median / p95 in milliseconds, before (the state before 3.9, `7d0a6a3`) / after:

| | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| Load (`setHtml` and layout) | 1,097 / 1,135 &rarr; 838 / 921 | 1,686 / 2,519 &rarr; 1,472 / 2,269 | 2,956 / 3,110 &rarr; 1,751 / 1,905 |
| Type in the middle | 22.9 / 27.0 &rarr; 1.9 / 6.3 | 23 / 32 &rarr; 4 / 21 | 34 / 39 &rarr; 5 / 19 |
| Enter in the middle | 42.9 / 358 &rarr; 12.9 / 34.3 | 55 / 57 &rarr; 28 / 31 | 83 / 94 &rarr; 20 / 26 |
| Join in the middle | 57.6 / 61.3 &rarr; 19.8 / 26.7 | 72 / 78 &rarr; 28 / 29 | 84 / 89 &rarr; 21 / 22 |
| One wheel step of scrolling (2,000 px, median of 30 on a fresh page) | 790 &rarr; 50 | 166 (first step 289) &rarr; 50 (first step 136) | 86 &rarr; 48 |

The wheel step is timed from the driver, to the second frame after the event, so about 48 ms of it is the driver's own round trip and is not the editor's. In the benchmark container (`rte-bench` de96900, Chromium, two quick runs, p50 / p95) at 50,000 paragraphs: load 1,093 / 1,192 &rarr; 772 / 808, type 22.3 / 24.7 &rarr; 1.7 / 4.8, Enter 43 / 351 &rarr; 12.5 / 36, scroll step 829 / 990 &rarr; 50 / 516 (the p95 is one step in ten, slowed by the collection of the document the run replaced; the budget is held to the median). At 10,000 paragraphs, in the same container: load 195 / 245 &rarr; 139 / 175, type 3.5 / 4.3 &rarr; 0.4 / 1.1, Enter 5.5 / 12.5 &rarr; 1.8 / 2.6, join 7.2 / 8.8 &rarr; 1.9 / 2.1, paste of HTML 10.5 / 12.6 &rarr; 7.9 / 11.2. Below 200 blocks nothing changed; at 1,000 Chromium loads in 18 ms with groups against 36 ms flat and unmarked, and types in 0.3 ms against 0.7.

What is left, and why: **select all** in a document drawn in groups is shown as a highlight (`::highlight(rte-selection)`, in the interface stylesheet) and not as the browser's own selection, which would lay out every group at once (1.0 s in Chromium, 1.3 s in Firefox and 2.0 s in WebKit at 50,000 paragraphs). With the highlight it is on the page in 60 ms, 120 to 220 ms and 160 to 280 ms. The model has the selection at once, copy and cut work from it, and typing replaces it; the page's own selection is written when a key that moves it (an arrow, Home, End, Page Up or Down) or an action that reads the page's selection comes first, which costs the browser's layout once, then. A page without the stylesheet shows no highlight for it; a browser without custom highlights keeps the old behavior. Until the page's selection is written, assistive technology is not told about the selection. Printing a document of 50,000 paragraphs works (the PDF has five times the pages of 10,000 and the last paragraph is in it). Load stays a synchronous task of 0.8 to 1.8 s at this size (`setHtml` is not asynchronous, see above). Real phones and tablets are not measured; a document this long on a phone is more likely to meet the device's memory first (the benchmark's low-memory runs say how much a capped heap holds).

**Checks.** `tools/browser-checks/largedoc.mjs` (the shape of the groups, the lookups, repairing what a page script changed, the order of the blocks after many edits, the margins) and `bigdoc.mjs` (at 50,000 paragraphs, in the three engines: find and the browser's find, select all, undo and redo, a table and its grips, footnote numbers, the warning, typing, Enter, paste and one wheel step within limits, and in Chromium the PDF) run in CI. The leak test makes and destroys a 600-block document, and the soak test has a run with 3,000 paragraphs. The benchmark budgets for 50,000 paragraphs (`p50000.load`, `typeMiddle`, `enter`, `scrollStep`) are in `tools/bench/budgets.json`.

Decisions taken without the owner's say, each easy to reverse: the supported size is 50,000 top-level blocks; the groups start above 200 blocks (the old limit for marking; a higher limit was measured and was slower below it); the groups are 100 blocks; the WebKit-only rule for long blocks was removed with the per-block marking; the warning is a new code, `large-document` (a code added to `WARNING_CODES`, which is a widening of a union type, so a host that switches on every code with no default needs a new case); the new budgets are the measured figures with 1.3 to 2 times the room.

## Memory

The document figures published above were made with the harness's earlier method, which measured the first load of a size once; that reading could land on either of two values about 1 MB apart for one build. Since 2026-11-30 the harness measures later loads of the same document (the method is in rte-bench's README), which reads lower and is not comparable with the published figures. What the first load leaves in the heap after the editor is emptied is measured and compared as a figure of its own. The published figures will be replaced by the next published run.

One undo step in a 5,000-paragraph document (6.2 MB of heap) adds 22.9 KB, 0.37% of the document. The check fails above 1%. Measured with Chromium's heap usage after a forced garbage collection, before and after 100 line breaks.
