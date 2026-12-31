# Moving the docs to the site: plan

Status: a proposal for the owner to agree on. Nothing in this file has moved yet.

The repo carries about 85,000 words of Markdown. Most of it is long, written for a reader who has already decided to read it, and sits where few people look. The plan is for the docs site to be the single source of truth for everything a user reads, shorter and with more code examples and drawings. The repo keeps a one-screen README and what has to sit next to the code.

## The rule for every file

Each file gets one of these:

- **Moves**: rewritten shorter for the site, with runnable examples. The repo file becomes a one-line pointer for one release, then goes.
- **Stays**: maintainers or CI use it, or GitHub looks for it.
- **Generated**: the source is code, a data file or doc comments. The site builds its page from the same source and the repo copy is no longer hand-edited.
- **Merged**: folded into another page.
- **Deleted**: out of date or superseded.

## Every file under docs/

| File | Words | Linked from tools, CI or source | Plan | Note |
| --- | ---: | ---: | --- | --- |
| `docs/ACCESS.md` | 579 | 2 | Moves | Read-only and disabled; one short page with a live example |
| `docs/ACCESSIBILITY.md` | 2699 | 2 | Moves | Split: a short guide, plus the keyboard and screen reader tables as reference |
| `docs/BLOCK-EDGES.md` | 1704 | 1 | Moves | Architecture page; every row is a test, so the table is generated from the tests |
| `docs/CLIPBOARD.md` | 2144 | 1 | Merged | Merge with PASTE into one "Copy and paste" page |
| `docs/CODE-BLOCKS.md` | 1140 | 0 | Moves | Feature page |
| `docs/COMMANDS.md` | 1681 | 3 | Generated | Already the source of the commands reference; the site builds from it |
| `docs/COMPAT.md` | 662 | 0 | Moves | One generic page; the 16 package READMEs shrink to a link |
| `docs/CONFORMANCE.md` | 1153 | 0 | Stays | Maintainer facing; points at the suites kept outside this repo |
| `docs/CONTENT-POLICY.md` | 3108 | 1 | Moves | Security guide; needs the most care, 6 inbound links |
| `docs/DECORATIONS.md` | 836 | 0 | Moves | Feature page |
| `docs/DETAILS.md` | 984 | 0 | Moves | Feature page |
| `docs/DISTRIBUTION.md` | 3353 | 0 | Deleted | Design sketch dated 2026-10-19, not kept in step; only the open-source half is true |
| `docs/ELEMENT.md` | 839 | 0 | Moves | Custom element guide |
| `docs/EMBEDS.md` | 2335 | 1 | Moves | Feature page |
| `docs/ERRORS.md` | 1178 | 2 | Moves | Warning codes; merge into the generated warnings reference |
| `docs/EVENTS.md` | 1033 | 1 | Generated | Generated events reference exists; keep the guidance, move the table |
| `docs/EXPORT.md` | 238 | 0 | Moves | Fold into "Saving and loading" |
| `docs/FONTS.md` | 675 | 1 | Moves | Feature page |
| `docs/FOOTNOTES.md` | 802 | 0 | Moves | Feature page |
| `docs/FUZZING.md` | 988 | 4 | Stays | Maintainer facing; 4 inbound links |
| `docs/HAND-TESTING.md` | 4892 | 2 | Stays | Maintainer facing; the owner follows it on devices |
| `docs/HEADLESS.md` | 4073 | 0 | Moves | Guide; 4,000 words, cut hard |
| `docs/HISTORY.md` | 415 | 1 | Moves | Architecture page (undo rules) |
| `docs/IMAGE-UPLOADS.md` | 1020 | 0 | Merged | Merge with IMAGES and the upload recipe |
| `docs/IMAGES.md` | 1999 | 0 | Moves | Feature page |
| `docs/KNOWN-ISSUES.md` | 1226 | 0 | Moves | A site page, so people find it; the repo keeps a pointer |
| `docs/LEAKS.md` | 1144 | 5 | Stays | Maintainer facing; the leak tool reads it |
| `docs/LINKS.md` | 1177 | 0 | Moves | Feature page |
| `docs/LISTS.md` | 1582 | 0 | Moves | Feature page |
| `docs/LOCALIZATION.md` | 1224 | 1 | Moves | Guide |
| `docs/MARKDOWN.md` | 1188 | 0 | Moves | Feature page |
| `docs/MEASUREMENTS.md` | 7797 | 8 | Generated | Numbers come from data files; a short site page is generated from them, 9 inbound links |
| `docs/MIGRATE.md` | 1047 | 0 | Merged | Merge with MIGRATION into one "Moving to the editor" guide |
| `docs/MIGRATION.md` | 1353 | 1 | Merged | See MIGRATE |
| `docs/MODES.md` | 435 | 0 | Moves | Feature page |
| `docs/PASTE.md` | 559 | 1 | Merged | Merge with CLIPBOARD |
| `docs/PLUGINS.md` | 3168 | 3 | Moves | The site already has a plugins guide; the plugin API table stays generated |
| `docs/PRESETS.md` | 984 | 1 | Moves | Guide |
| `docs/PUBLISH-READINESS.md` | 905 | 0 | Deleted | Snapshot from before the first release |
| `docs/PUBLISH-STATUS.md` | 945 | 0 | Deleted | Snapshot from 2026-10-24 |
| `docs/RELEASING.md` | 4546 | 9 | Stays | Maintainer facing; the support policy part is already on the site |
| `docs/ROADMAP.md` | 2116 | 4 | Generated | Generated from tools/roadmap/roadmap.json; the site shows the milestones |
| `docs/SCRIPT-TAG.md` | 584 | 4 | Moves | Quick start page |
| `docs/SELECTION.md` | 653 | 1 | Moves | Architecture page |
| `docs/SERVER-RENDERING.md` | 667 | 0 | Merged | Merge with the server rendering recipe |
| `docs/SERVER.md` | 2542 | 0 | Moves | Guide; 6 inbound links |
| `docs/STABILITY.md` | 1417 | 3 | Generated | Generated from tools/stability.txt; the site renders it |
| `docs/SUGGESTIONS.md` | 477 | 0 | Moves | Feature page |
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
| `README.md` | Cut to one screen: what it is, install, one example, links. The README checks keep guarding it. |
| `CONTRIBUTING.md`, `GOVERNANCE.md`, `CODE_OF_CONDUCT.md`, `AI_POLICY.md`, `MEMBERS.md`, `CHANGELOG.md`, `.github/PULL_REQUEST_TEMPLATE.md` | Stay. GitHub looks for them. The site links to them. `CONTRIBUTING.md` (2,300 words) gets shorter. |
| `packages/*/README.md` (12 packages) | Stay, cut to install, one example and a link to that package's page. npm shows these. |
| `packages/rte-compat-*/README.md` (16) | Generated from one template, each a link plus the package's own mapping. |
| `starters/*/README.md` (12) | Stay, short. They are read inside a cloned starter. |
| `playground/README.md`, `tools/*/README.md`, `tools/agent-test/TASK.md` | Stay. Maintainer facing. |

## What needs care

1. **Files that tools, CI or tests read.** About 35 of the docs files are referenced from `tools/`, `.github/` or package source. The most linked: `SUPPORT.md` (10), `MEASUREMENTS.md` (9), `SERVER.md` and `CONTENT-POLICY.md` (6 each), `LEAKS.md` (5). Each reference is repointed in the same pull request that moves the file.
2. **Tests that read doc text.** `tools/readme-checks.test.mjs`, `tools/support-window.test.mjs` and `tools/performance-wording.test.mjs` check wording. Each rule moves to wherever the text moves, or the check reads the site source.
3. **Old links.** Every moved file gets a redirect on the site and a pointer in the repo for one release. Links in published npm READMEs and in the 0.8.0 changelog cannot be edited, so the redirects must last.
4. **Staying in step.** A CI rule: a change under `packages/` that alters an option, command, event or warning must fail unless the generated reference is current. This already holds for `docs/api` (`check:api-reference`). Guides need an owner per page and a "tested against" version, which the site already shows.
5. **Examples must run.** `check:recipes` and `check:examples` run the recipe and API examples today. New examples on the site should come out of the same runners, not be pasted in.
6. **Word checks.** The denylist and "no competitor references" checks cover the site copies as well. The site session runs them there.
7. **Drawings.** Architecture pages (`BLOCK-EDGES`, `SELECTION`, `HISTORY`, plus a pipeline page: parse, policy, model, render) are the natural place for interactive isometric drawings. They need the owner's chosen tool first.

## Order of work

1. The owner agrees this list. Changes to a row are just edits to this file.
2. Quick start, install and the 12 package READMEs, because they are what people see first.
3. Feature guides in batches of about six, each batch one pull request with its tool references repointed.
4. Merges and deletions.
5. Generated pages (`MEASUREMENTS`, `STABILITY`, `ROADMAP`, `KNOWN-ISSUES`).
6. Architecture pages with drawings.
7. Redirects, pointers, and the CI rule from item 4.

## Questions for the owner

- Are the deletions right? `DISTRIBUTION.md` is a design sketch from before the first release. The two `PUBLISH-*` files are snapshots from October.
- `KNOWN-ISSUES.md` and `VERIFY.md` fit either place. The plan puts the first on the site and keeps the second in the repo.
- Should the repo pointer files last one release or until 1.0?
