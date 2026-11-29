# Fuzzing and property tests

Two kinds of generated tests look for the bugs that hand-written examples miss. Both are in this repository, use nothing but Node, and run on every change with a small budget and nightly with a larger one.

## The fuzzer (`tools/fuzz`)

It feeds the parts that read untrusted input with generated and mutated input, and checks what comes out.

| Target | What is called | What must hold |
| --- | --- | --- |
| `html` | `importHtml` with each content profile, then `exportHtml` | The HTML written back holds only the editor's own elements, no event handlers, no link or image address with a scheme outside the allowed ones, no style that loads or runs anything |
| `paste` | `defaultPaste` and the semantic import, then `exportHtml` | The same |
| `markdown` | `parseMarkdown`, then `exportHtml` | The same |
| `svg` | `sanitizeSvg` | No script, event handler, link out of the picture, animation or foreign content; cleaning the result again gives the same text |
| `url` | `safeUrl` | An address that is let through has no scheme or an allowed one, however it is disguised |

For every target, a thrown error is a finding, and so is a call that takes longer than 2 seconds. A call that never returns is a finding too: the inputs run in a worker thread, and the runner stops a worker that goes silent and saves the input it was given. The heap is read after a collection every 2,000 inputs, and growth of more than 32 MB after the warm-up is reported as a leak.

The input comes from a grammar for each target (markup with the tricks that break sanitizers: entities, control characters and Unicode spaces in schemes, unclosed tags and comments, foreign elements), and from mutations of the corpus in `tools/fuzz/corpus/<target>/` and of the captured paste fixtures in `fixtures/paste`. It is not coverage-guided: Node offers no coverage feedback cheap enough to steer by without a dependency.

```sh
node tools/fuzz/fuzz.mjs --seconds 30              # all targets, a random seed
node tools/fuzz/fuzz.mjs --seconds 600 --seed 42 --target html,svg
```

A finding is printed with its seed and saved as `tools/fuzz/crashes/<target>-<hash>.txt`. `tools/fuzz/fuzz.test.mjs` replays every saved file with the tool tests, so it fails until the bug is fixed; once fixed, the file stays as a test. The same test runs the corpus and a short fixed-seed run.

CI runs 20 seconds on every change (`ci.yml`) and 10 minutes nightly (`nightly.yml`).

### What it found

- **A link scheme hidden behind a Unicode space.** `safeUrl` checked the address with ASCII spaces and control characters taken out, then returned it trimmed, and trimming also removes spaces such as U+2006 and the no-break space. `<a href="&#x2006;javascript:alert(1)">` came out as a `javascript:` link. Fixed in the core.
- **An SVG `url(` that is never closed.** CSS reads it to the end of the value, so `fill="url(https://…"` kept a reference to another file. Fixed in the SVG cleaner.

## Property tests (`packages/rte-core/src/property.test.ts`)

Random documents and random steps through the engine: typing, deleting, Enter, line breaks, paste, every registered command with generated arguments, undo, redo and selection moves. After every step:

- the selection is valid: both ends are in containers that exist, at offsets inside them;
- the document is normalized: no empty text runs, no two neighbouring runs with the same marks, no empty document, cell or quote;
- export then import is stable: the HTML read back gives the same HTML;
- each plugin normalizer is idempotent.

At the end, undo all the way gives the first document, and redo all the way gives the furthest one. A failure is shortened to the fewest steps that still fail and printed with its seed.

A fixed set of 40 seeds runs with `pnpm test`. `RTE_PROPERTY_SEED=<n>` runs that seed, and `RTE_PROPERTY_RUNS=<n>` runs that many seeds from it; the nightly job gives it a random seed and 2,000 runs.

### What they found

Each was fixed with a test of its own: a line break at the end of a block, an empty first line of a code block, an empty first paragraph of a list item, and a space after a run that ends in a space were lost through export and import; a code block turned into a paragraph kept its new lines as text; a document of only rules had nowhere for the caret; replace all and deleting a table's last column left the selection outside the document; the caret landed past the end after pasting blocks with a rule among them; runs with the same marks in another order were not merged; a numbered list starting at 1 was written with `start="1"` and read back without it; an empty row a merged cell reaches into was dropped on load; and indent in a footnote nested it in a list.

### Known differences the round trip allows

These are made on purpose by the importer, and the round-trip rule takes them out before comparing. Whether the model should hold them at all is open.

- Bold inside a heading is dropped on import (a heading is bold by itself), while bolding text in a heading keeps the mark.
- In a table cell, a footnote and a definition list entry, empty paragraphs and spaces at the end are dropped on import (these are read the way pasted content is, so `<td>&nbsp;</td>` is an empty cell).
- A tab in text outside a code block is written as it is, and HTML reads it as a space.

## Not covered

- Two weeks of nightly runs without a finding (the roadmap's bar for 7.2) is a matter of time; the record is the nightly job's history.
- The browser's own parsing: the fuzzer runs the editor's string importer in Node, not a page. The browser checks cover pasting into a real page.
