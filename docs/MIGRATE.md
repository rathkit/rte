# Moving stored HTML to the editor

Content that was written before the editor existed is HTML in files or database rows. The editor reads it with its content policy
([CONTENT-POLICY.md](CONTENT-POLICY.md)): it keeps what it has a place for, writes it back in its own form, and drops the rest. This page is
the tool that tells you, before anything is written, what a profile would drop from your content, and writes the cleaned HTML when you
say so. It is in `@rathkit/rte-server` and has no dependencies. The steps to move a whole integration are in [MIGRATION.md](MIGRATION.md).

```sh
npm install --save-dev @rathkit/rte-server @rathkit/rte-core
npx rte-migrate ./content            # a report, nothing written
npx rte-migrate ./content --compare  # all three profiles, side by side
npx rte-migrate ./content --write    # write the cleaned HTML over the files
```

## The report

For each file it says one of:

| Status | Meaning |
| --- | --- |
| `unchanged` | the editor would write the same HTML |
| `changed` | the HTML would be rewritten, and every word and image is kept; the lines under it say which markup goes |
| `lossy` | text or an image would be lost |
| `unreadable` | the editor cannot read the file as a whole (longer than the profile's `maxInputLength`, or the reader failed). It is never written |
| `error` | the file could not be read or written |

Under a file that would change, the report lists what is gone, counted by name:

```
changed    content/quarterly.html
    elements gone: center x1, font x1
    attributes gone: table[border] x1, table[cellpadding] x1
    style properties gone: background-color x1, font-family x1
```

- **elements** that are not in the output (`font`, `center`, `iframe`, `form`). Their text stays, unless the words are listed as lost.
- **attributes** by `tag[name]`, **style properties** by name, **links** and **images** by what they point to (`javascript`, `data`, `relative`).
- Presentation attributes the editor reads as a style (`align`, `bgcolor`, `font color`) are counted as that style, and a style the editor keeps as bold, italic,
  underline or strike-through is counted as that element, so a kept `font-weight: bold` is not reported as gone.
- **text lost**: words in the input that are not in the output, so a frame's fallback text or a form control's label shows up. The text of a `script` or `style`
  is not text and is not counted. At most the first 20 words are listed; the count is the whole.

The report counts what is in the markup before and after. It does not say where in the file each thing was, and a name that is both dropped from one place and kept in
another shows as the difference.

## Choosing a profile

`--profile strict|standard|loose` is the editor's `content.profile` (the roadmap called the third one "permissive"; it is named `loose`).
`--compare` runs all three on each file, which is the way to choose: the strictest profile never takes out less than a looser one.

| Profile | For | Drops, compared with `standard` |
| --- | --- | --- |
| `strict` | content from people you do not trust | colors, alignment, indents and every other style; `tel:` links; `data:` images; markup nested over 32 deep |
| `standard` (default) | most content | |
| `loose` | content you trust | keeps `sms:` and `ftp:` links; larger `data:` images; markup nested up to 200 deep |

Single choices on top of a profile (`linkSchemes`, `maxDepth`, ...) are options of the library, not the command; see "From code".

## Writing

Nothing is written unless you ask.

| Flag | |
| --- | --- |
| `--write` | writes the cleaned HTML over each file that would change. Files that are `unchanged` or `unreadable` are not touched |
| `--out <folder>` | writes cleaned copies into the folder, keeping each file's place under the folder you named; the originals stay |
| `--backup` | with `--write`, keeps each original beside it as `<name>.orig` |
| `--check` | exits with 1 when any file would change, for a repository that keeps HTML and wants to know it is clean |
| `--list <file>` | also reads paths from a file, one per line |
| `--ext .html,.htm` | the extensions read inside folders (a file named on its own is always read) |
| `--json` | prints the report as JSON, without the cleaned HTML |

A file is written by writing a temporary file next to it and renaming it. Hidden folders and `node_modules` are skipped.

The exit status is 0 when the run finished, 1 when a file could not be read, was `unreadable`, or `--check` found a change, and 2 when the command
was used wrongly.

Read the report of a first run, and keep the originals: the editor's output is the editor's reading of the markup, and what it dropped is gone from the written file.

## From code

For HTML in a database, call the library on each row instead of the command:

```js
import { inspectHtml, compareProfiles } from "@rathkit/rte-server/migrate";

const report = inspectHtml(row.body, { content: { profile: "standard" } });
if (report.error) skip(row); // not read as a whole: do not store report.output
else if (!report.lossless) review(row, report); // report.elements, report.lostWords, ...
else store(row, report.output);
```

`inspectHtml(html, { content, svg })` returns `{ profile, output, error, changed, elements, attributes, styles, links, images, lostWords, lostWordCount, lossless }`.
`compareProfiles(html)` returns that for each profile. `inventory(html)` counts what is in a piece of markup. `runMigrate(argv, io)` is the command itself.
`@rathkit/rte-core` is a peer dependency, as for `cleanHtml`. The reader the report uses to look at the input is `@rathkit/rte-core/html` (`parseHtml`).

## Tested against

`packages/rte-server/src/migrate/corpus/` holds mixed HTML: markup from before stylesheets (`font`, `center`, `align`, `bgcolor`), inline styles (some that
position or hide text), markup that tries to run script, load a page or hide a script address, many kinds of links and images, and a page already
written the editor's way. `report.test.ts` reads each file with each profile and checks what is gone, that reading the output again changes nothing, and that a
stricter profile never takes out less than a looser one. `cli.test.ts` checks the dry run writes nothing, and each way of writing.
