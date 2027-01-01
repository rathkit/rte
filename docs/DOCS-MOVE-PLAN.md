# Moving the docs to the site: plan

Status: agreed by the owner on 2026-12-31, and changed on 2027-01-01: the text of a guide stays in this repo, in `docs/guides/`, and the site builds its page from it.

The repo carries about 85,000 words of Markdown. Most of it is long, written for a reader who has already decided to read it, and sits where few people look. The plan is for the docs site to be the single source of truth for everything a user reads, shorter and with more code examples and drawings. The repo keeps a one-screen README and what has to sit next to the code.

## The rule for every file

Each file gets one of these:

- **Moves**: rewritten shorter as a page in `docs/guides/`, with code the tests run. The site builds its page from that file at each release, as it does for the recipes and the API reference, so there is one text and it matches the release. The old file goes. **Moved** means done.
- **Stays**: maintainers or CI use it, or GitHub looks for it.
- **Generated**: the source is code, a data file or doc comments. The site builds its page from the same source and the repo copy is no longer hand-edited.
- **Merged**: folded into another page.
- **Deleted**: out of date or superseded.

## Every file under docs/

| File | Words | Linked from tools, CI or source | Plan | Note |
| --- | ---: | ---: | --- | --- |
| `docs/ACCESS.md` | 579 | 2 | Moved | Now `docs/guides/read-only.md` |
| `docs/ACCESSIBILITY.md` | 2699 | 2 | Moves | Split: a short guide, plus the keyboard and screen reader tables as reference |
| `docs/BLOCK-EDGES.md` | 1704 | 1 | Moves | Architecture page; every row is a test, so the table is generated from the tests |
| `docs/CLIPBOARD.md` | 2144 | 1 | Merged | Merge with PASTE into one "Copy and paste" page |
| `docs/CODE-BLOCKS.md` | 1140 | 0 | Moves | Feature page |
| `docs/COMMANDS.md` | 1681 | 3 | Stays | Written by hand, and a source: `tools/api-reference.mjs` and the stability test read it. The site shows the reference generated from it |
| `docs/COMPAT.md` | 662 | 0 | Moves | One generic page; the 16 package READMEs shrink to a link |
| `docs/CONFORMANCE.md` | 1153 | 0 | Stays | Maintainer facing; points at the suites kept outside this repo |
| `docs/CONTENT-POLICY.md` | 3108 | 1 | Moves | Security guide; needs the most care, 6 inbound links |
| `docs/DECORATIONS.md` | 836 | 0 | Moves | Feature page |
| `docs/DETAILS.md` | 984 | 0 | Moved | Now `docs/guides/collapsible-sections.md` |
| `docs/DISTRIBUTION.md` | 3353 | 0 | Deleted | Design sketch dated 2026-10-19, not kept in step; only the open-source half is true |
| `docs/ELEMENT.md` | 839 | 0 | Moves | Custom element guide |
| `docs/EMBEDS.md` | 2335 | 1 | Moves | Feature page |
| `docs/ERRORS.md` | 1178 | 2 | Moves | The text moves. The warning codes table stays in the repo, because `tools/api-reference.mjs` reads it |
| `docs/EVENTS.md` | 1033 | 1 | Moves | Written by hand; the event contract becomes a guide beside the generated events reference |
| `docs/EXPORT.md` | 238 | 0 | Moves | Fold into "Saving and loading" |
| `docs/FONTS.md` | 675 | 1 | Moved | Now `docs/guides/fonts.md` |
| `docs/FOOTNOTES.md` | 802 | 0 | Moved | Now `docs/guides/footnotes.md` |
| `docs/FUZZING.md` | 988 | 4 | Stays | Maintainer facing; 4 inbound links |
| `docs/HAND-TESTING.md` | 4892 | 2 | Stays | Maintainer facing; the owner follows it on devices |
| `docs/HEADLESS.md` | 4073 | 0 | Moves | Guide; 4,000 words, cut hard |
| `docs/HISTORY.md` | 415 | 1 | Moves | Architecture page (undo rules) |
| `docs/IMAGE-UPLOADS.md` | 1020 | 0 | Merged | Merge with IMAGES and the upload recipe |
| `docs/IMAGES.md` | 1999 | 0 | Moves | Feature page |
| `docs/KNOWN-ISSUES.md` | 1226 | 0 | Moves | A page on the site, so people find it, built from the file here |
| `docs/LEAKS.md` | 1144 | 5 | Stays | Maintainer facing; the leak tool reads it |
| `docs/LINKS.md` | 1177 | 0 | Moves | Feature page |
| `docs/LISTS.md` | 1582 | 0 | Moves | Feature page |
| `docs/LOCALIZATION.md` | 1224 | 1 | Moves | Guide |
| `docs/MARKDOWN.md` | 1188 | 0 | Moves | Feature page |
| `docs/MEASUREMENTS.md` | 7797 | 8 | Moves | Written by hand. A short numbers page on the site; the method stays next to the tools that measure |
| `docs/MIGRATE.md` | 1047 | 0 | Merged | Merge with MIGRATION into one "Moving to the editor" guide |
| `docs/MIGRATION.md` | 1353 | 1 | Merged | See MIGRATE |
| `docs/MODES.md` | 435 | 0 | Moved | Now `docs/guides/editing-modes.md` |
| `docs/PASTE.md` | 559 | 1 | Merged | Merge with CLIPBOARD |
| `docs/PLUGINS.md` | 3168 | 3 | Moves | The site already has a plugins guide; the plugin API table stays generated |
| `docs/PRESETS.md` | 984 | 1 | Moves | Guide |
| `docs/PUBLISH-READINESS.md` | 905 | 0 | Deleted | Snapshot from before the first release |
| `docs/PUBLISH-STATUS.md` | 945 | 0 | Deleted | Snapshot from 2026-10-24 |
| `docs/RELEASING.md` | 4546 | 9 | Stays | Maintainer facing; the support policy part is already on the site |
| `docs/ROADMAP.md` | 2116 | 4 | Stays | The milestone sections can be printed from `tools/roadmap/roadmap.json`, the rest is written by hand |
| `docs/SCRIPT-TAG.md` | 584 | 4 | Moves | Quick start page |
| `docs/SELECTION.md` | 653 | 1 | Moves | Architecture page |
| `docs/SERVER-RENDERING.md` | 667 | 0 | Merged | Merge with the server rendering recipe |
| `docs/SERVER.md` | 2542 | 0 | Moves | Guide; 6 inbound links |
| `docs/STABILITY.md` | 1417 | 3 | Generated | Its tables come from `tools/stability.txt`, the text around them is written by hand; the site renders both |
| `docs/SUGGESTIONS.md` | 477 | 0 | Moved | Now `docs/guides/suggestions.md` |
| `docs/SUPPORT.md` | 3526 | 9 | Moves | The support policy is already live on the site; 10 inbound links to repoint |
| `docs/TABLES.md` | 2422 | 2 | Moves | Feature page |
| `docs/UI.md` | 3417 | 2 | Moves | Guide; cut hard |
| `docs/UPGRADE.md` | 643 | 0 | Moves | Fold into the quick start |
| `docs/VERIFY.md` | 705 | 2 | Stays | Short; also useful on the site next to the install page |
| `docs/recipes/README.md` | 331 | 11 | Moves | Already written for the site; add live demos |
| `docs/recipes/accessibility.md` | 538 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/content-security-policy.md` | 631 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/custom-plugin.md` | 640 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/custom-toolbar.md` | 460 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/forms-and-validation.md` | 399 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/saving-and-loading.md` | 590 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/server-rendering.md` | 410 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/theming.md` | 564 | 0 | Moves | Already written for the site; add live demos |
| `docs/recipes/upload-endpoint.md` | 645 | 0 | Moves | Already written for the site; add live demos |

The 36 files in `docs/api/` are generated by `tools/api-reference.mjs`. The site already builds from them, so they stay as the generated source.

## The other Markdown files

| Files | Plan |
| --- | --- |
| `README.md` | Cut to one screen (done): what it is, install, one example, links. The README checks keep guarding it. |
| `CONTRIBUTING.md`, `GOVERNANCE.md`, `CODE_OF_CONDUCT.md`, `AI_POLICY.md`, `MEMBERS.md`, `CHANGELOG.md`, `.github/PULL_REQUEST_TEMPLATE.md` | Stay. GitHub looks for them. The site links to them. `CONTRIBUTING.md` (2,300 words) gets shorter. |
| `packages/*/README.md` (12 packages) | Stay, cut to install, one example and a link to that package's page. npm shows these. |
| `packages/rte-compat-*/README.md` (16) | Stay, trimmed. The site builds its migration pages from the intro, install line, example and "What it covers" of each, so those parts are the source and are kept. |
| `starters/*/README.md` (12) | Stay, short. They are read inside a cloned starter. |
| `playground/README.md`, `tools/*/README.md`, `tools/agent-test/TASK.md` | Stay. Maintainer facing. |

## Visuals and live examples

Ideas the owner passed on, sorted by what suits an editor. A visual has to show something true about the editor, and the live editor is the best one there is.

**First**

- **Live editor beside its code.** The examples are files in `examples/`, tested here and read by the site from a release tag. Change an option in the snippet and the editor next to it changes. The playground already does this for the whole configuration; a guide needs a small version with two or three options.
- **Code that morphs between steps.** One snippet that grows from the basic setup to a toolbar, a plugin and an upload handler, with the changed lines marked. Also for switching between frameworks.
- **Copy for an agent.** A button beside the install command that copies a short prompt with the install, the quick start and the link to `llms.txt`.

**Next, for the architecture pages**

- **Layer stack.** An isometric drawing that separates on hover: the core with no dependencies, then the interface, then the framework wrappers, with plugins in their slots.
- **Data flow.** The path of a paste, drawn as a moving line: clipboard, content policy, document, page. Each stop shows the HTML at that point, taken from a real run.

**Later, or only in part**

- **Types on hover** in TypeScript snippets, worked out when the site is built.
- **Step-through terminal** for the install and release verification pages. The output is recorded from a real run.
- **Numbers as charts**, only from our own measured runs.

**Not planned**

- **Before and after, or speed against others.** The editor's docs do not compare it with other products.
- **Paid plugin slots and on/off switches.** Nothing paid exists yet, so there is nothing true to show. The layer stack leaves room for them.

Every visual works with a keyboard, has a text version, stays still when the reader asks for reduced motion, and loads only when it is near the screen. The text and code on a page are complete without it.

## What needs care

1. **Files that tools, CI or tests read.** About 35 of the docs files are referenced from `tools/`, `.github/` or package source. The most linked: `SUPPORT.md` (10), `MEASUREMENTS.md` (9), `SERVER.md` and `CONTENT-POLICY.md` (6 each), `LEAKS.md` (5). Each reference is repointed in the same pull request that moves the file.
2. **The API reference reads the feature pages.** `tools/api-reference.mjs` takes command descriptions from `COMMANDS.md` and then from the other files in `docs/`. Before a feature page moves, its command descriptions go into `COMMANDS.md`, or `docs/api` loses them. This comes first in the order of work.
3. **Tests that read doc text.** `tools/readme-checks.test.mjs`, `tools/support-window.test.mjs` and `tools/performance-wording.test.mjs` check wording. Each rule moves to wherever the text moves, or the check reads the site source.
4. **Old links.** The npm READMEs and the changelog link to files at a release tag, and those keep working. A page the site drops or renames gets a redirect there, so tell the site when a guide's file is renamed. A link in this repo is changed in the pull request that moves the file. The site's page script has to know `docs/guides/` before it builds from the first release that has it.
5. **Staying in step.** A CI rule: a change under `packages/` that alters an option, command, event or warning must fail unless the generated reference is current. This already holds for `docs/api` (`check:api-reference`). Guides need an owner per page and a "tested against" version, which the site already shows.
6. **Examples must run.** `check:recipes` and `check:examples` run the recipe and API examples today. New examples on the site should come out of the same runners, not be pasted in.
7. **Word checks.** The denylist and "no competitor references" checks cover the site copies as well. The site session runs them there.
8. **Drawings.** Architecture pages (`BLOCK-EDGES`, `SELECTION`, `HISTORY`, plus a pipeline page: parse, policy, model, render) are the natural place for interactive isometric drawings. They need the owner's chosen tool first.

## Order of work

1. Agree this list (done). A later change to a row is an edit to this file.
2. Command descriptions into `COMMANDS.md`, then quick start, install and the 12 package READMEs, because they are what people see first.
3. Feature guides in batches of about six, each batch one pull request with its tool references repointed.
4. Merges and deletions.
5. Reference pages (`MEASUREMENTS`, `STABILITY`, `KNOWN-ISSUES`).
6. Architecture pages with drawings.
7. Redirects on the site, and the CI rule ("Staying in step").

## Decided

- The live editor beside its code is the first visual to build.
- `DISTRIBUTION.md`, `PUBLISH-READINESS.md` and `PUBLISH-STATUS.md` are deleted.
- `KNOWN-ISSUES.md` moves to the site, and `VERIFY.md` stays in the repo.
- The text of the guides stays in this repo and the site builds from it (2027-01-01). This replaces the pointer files: links to an old file at a release tag keep working, because the tag has it.
