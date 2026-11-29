# Code blocks

A code block is a `pre` block of plain text. It may name its language. The core reads, keeps and writes the language; the opt-in
plugin `@rathkit/rte-core/code` adds the picker, Tab, a copy command and highlighting.

## The language in the document

- **In the model:** `CodeBlock.lang`, a lower-case name made of letters, digits and `+ # . -`, at most 32 characters (`js`, `python`, `c++`).
  If there is no language, the field is absent.
- **HTML in:** `language-x` or `lang-x` in the `class` of the `pre` or of the `code` inside it (`<pre><code class="language-js">`). Case is
  dropped. A class that is not a safe name is ignored, and so is every other class.
- **HTML out:** `<pre><code class="language-js">…</code></pre>` when the block has a language. Without one it is a plain `<pre>…</pre>`,
  as before, so documents without languages save exactly as they did.
- **Markdown:** the first word of a fence's info string is the language (```` ```ts ````), and the fence is written with it.
- Edits, copy and paste, undo and moving the block keep the language. Turning the block into a paragraph drops it.

## The plugin

```js
import { codeBlocks, tokenize } from "@rathkit/rte-core/code";

createEditor({ element, plugins: [codeBlocks({ highlight: tokenize })] });
```

| Option | Default | What it does |
| --- | --- | --- |
| `languages` | `DEFAULT_LANGUAGES` (JavaScript, TypeScript, HTML, CSS, JSON, Python, Shell) | The languages the picker offers, as `{ value, label }`, in order. "Plain text" (no language) always comes first. `code.language` takes only these. |
| `tab` | `true` | Tab and Shift+Tab indent and outdent lines in a code block. `false` leaves Tab to the browser. |
| `indent` | two spaces | One step of indent: `"\t"` or one to eight spaces. |
| `highlight` | none | A highlighter: the built-in `tokenize`, or your own (see below). Without it nothing is highlighted, and the tokenizer is not loaded. |
| `copy` | `false` | Adds a "Copy code" button to the selection toolbar and the context menu. |

### Commands

| Command | Argument | State |
| --- | --- | --- |
| `code.language` | a language from `languages`, or `""` for none | enabled where a code block is selected; `value` is its language (`""` for none) |
| `code.indent`, `code.outdent` | none | enabled in a code block |
| `code.copy` | none | writes the block's text to the system clipboard (`navigator.clipboard`); does not change the document |

### The picker

The picker is a `select` item, `code-language`, in the main toolbar (`toolbar.main`). The headless toolbar and the styled interface already
draw selects, so it needs no interface code of its own: it is disabled outside code, shows the current language, and sets the language of
every selected code block in one undo step. Its words are `item.code-language` and `item.code-language=<value>` (see
[LOCALIZATION.md](LOCALIZATION.md)). A block whose language is not in the host's list, which can happen with imported HTML, keeps the
language. The picker has no choice that matches it until another language is chosen.

### Tab

- With nothing selected, Tab puts one step of indent at the caret.
- With text selected, Tab indents every line the selection touches. A selection that ends at the start of a line leaves that line alone.
- Shift+Tab takes up to one step (a tab or the spaces of one step) from the start of each line it touches.
- Each is one undo step, and the selection moves with the text.
- In a code block the key is always taken, even when there is nothing to outdent, so it never moves the list item around the block.
- **To leave the editor with the keyboard, press Escape and then Tab** (or Shift+Tab). This works everywhere in the editor
  ([ACCESSIBILITY.md](ACCESSIBILITY.md)).
- Tab is shared with lists and tables. The plugin added first gets the first try. In a code block inside a table cell, Tab moves to the
  next cell with the standard plugins, because tables are added before this plugin. Add `codeBlocks` first for Tab to indent there.

## Highlighting

Highlighting changes only what the page looks like. **The document never holds it, and neither does the HTML that the editor saves,
copies or exports.** The plugin draws with the browser's custom highlights (`CSS.highlights`). These are ranges over the text that is
already on the page, so the caret, typing, input methods, the spell checker and the mapping between the page and the document behave
the same with highlighting on. In a browser without custom highlights, code is shown plain.

Each kind of token is a highlight named `rte-code-<kind>`, which a stylesheet colors:

```css
.my-editor ::highlight(rte-code-keyword) { color: #0b57d0; }
.my-editor ::highlight(rte-code-string) { color: #86590f; }
.my-editor ::highlight(rte-code-comment) { color: #5f6368; }
```

The styled interface (`@rathkit/rte-ui`) colors all seven kinds with its theme's colors. A highlight can set the color, background,
decoration and shadow of the text. It cannot set font weight or style.

### The built-in tokenizer

`tokenize(text, lang)` knows JavaScript and TypeScript (`js`, `ts`, `jsx`, `tsx`, `javascript`, `typescript`, `mjs`, `cjs`), `python` (`py`), `css`
(`scss`), `json`, `html` (`xml`, `svg`) and shell (`sh`, `bash`, `shell`, `zsh`). The kinds are `comment`, `string`, `number`, `keyword`,
`literal`, `tag` and `attribute`. It is one regular expression per language, not a parser, so it can be wrong at the edges. For example,
a JavaScript regular expression literal is not recognized. Its time grows with the length of the text (a test feeds it text built to
make a regular expression backtrack).

### Your own highlighter

A highlighter is `(text, lang) => { from, to, kind }[]`: offsets into the block's text, in order and not overlapping, with a kind made of
lower-case letters, digits and dashes. The plugin skips tokens that break these rules. If the highlighter throws, that block is shown
plain. It runs again after an edit to a block that has a language, so it must be quick. A host can wrap a bigger library in this
function, and the editor does not depend on that library.

### Highlighted HTML outside the editor

`highlightHtml(text, lang, highlight = tokenize)` returns a block's text as escaped HTML, with each token in
`<span class="rte-code-<kind>">`. Use it to show saved content highlighted on a page that does not run the editor. The editor's own
HTML never contains these spans.

## Limits

- Highlighting needs custom highlights: Chromium 105, Safari 17.2 and Firefox 140 or later. The browser checks run in all three
  engines that the checks use.
- The language picker is a plain list. It has no search, which a long list of languages would need.
- A screen reader is not told the language of a block. The picker shows it when the caret is in the block.
