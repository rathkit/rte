# Block and inline style presets

Named styles come from a list the host gives. Each style is a class name, a label, and where it can go. A block style goes on blocks: a
paragraph, heading, list or table carries at most one, written as `class="name"`. An inline style goes on selected text, written as
`<span class="name">`. The editor never writes CSS for a style: what
`lead` or `note` looks like is up to the host's stylesheet. This is the opt-in `@rathkit/rte-core/presets` plugin. It is not in the
standard editor, because a list only the host can write is what makes it useful.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { presets } from "@rathkit/rte-core/presets";

const editor = createEditor({
  element,
  plugins: [presets({
    styles: [
      { name: "lead", label: "Lead paragraph" },                                  // paragraphs only (the default)
      { name: "note", label: "Note", blocks: ["p", "h", "ul", "ol"] },             // `h` is every heading level
      { name: "kicker", label: "Kicker", blocks: ["h2"] },
      { name: "data", label: "Data table", blocks: ["table"] },
      { name: "term", label: "Term", inline: true },                                // on selected text
    ],
  })],
});
```

## The list

- `name` is the class: a letter, then up to 63 letters, digits, `-` or `_` (`STYLE_NAME`). A name that is not that, or a name given twice,
  is left out, and the editor's warning handler is told (`plugin-message`).
- `blocks` names the tags it can go on: `p`, `h1` to `h6` (or `h` for all six), `ul`, `ol`, `table`. Without it, a style goes on
  paragraphs only.
- `inline: true` makes it an inline style. `blocks` is then ignored. Text carries at most one inline style at a time.
- Block styles cover paragraphs, headings, lists and tables. Quotes, code blocks, rules and definition lists take no block style.

## In and out

- **HTML out:** `<p class="lead">`, `<ul class="note">`, `<table class="data">`, `<span class="term">`. An inline style is a mark
  (`{ type: "class", value }` in the model) and nests outside the other marks. A styled paragraph alone in a table cell is written as a
  `<p>`, so its class is kept.
- **HTML in:** a block's or a span's `class` is read only through this list (asked with the tag `span` for text). For each name in the attribute, in order, the first that the list allows
  for that tag is kept, and the rest of the attribute is dropped. A class that is not in the list, or not allowed on that kind of block,
  is dropped. This applies to loading, `setHtml` and pasting alike, in every content profile, and the class is never used for anything
  else. Without the plugin, no class is kept (`docs/CONTENT-POLICY.md`, "Attributes"). Taking the plugin away stops classes from being
  read. Classes already in the document stay until something changes them.
- **Markdown** has no classes. `exportMarkdown` drops them, and Markdown in carries none.

## Editing

| Command | Argument | Does |
| --- | --- | --- |
| `style.block` | a style's name, or `""` | For each selected container (paragraph, heading, list item, cell), puts the style on the innermost block around it that the style fits: the paragraph itself, the list an item is in, or the table a cell is in. If every such block already has that style, the style is taken away. `""` clears the style from the innermost styled block of each. One undo step. A name not in the list, or one that fits nothing at the selection, changes nothing. Value: the class of the innermost block at the caret that some style fits, or `""` |
| `style.inline` | an inline style's name, or `""` | Puts the style on the selected text; if all of it already has that style, takes it away. `""` takes any inline style away, and so does Clear formatting (`format.clear`). Off with no selection. Value: the inline style of the first selected character, or of the character before the caret |

- Enter at the end of a styled paragraph gives the new paragraph the same style, as it does the alignment.
- A block that an edit turns into a kind its style does not fit loses the style. For example, a `lead` paragraph made into a heading
  loses `lead`. A repair runs after every edit, and blocks it has already checked are not looked at again, so its cost follows the
  blocks the edit made.
- A paragraph that becomes a list item loses its own style, because list items carry none. The list can have one.

## The menu

The plugin adds a Styles menu to the main toolbar (group `block`). It lists the block styles, one checkbox entry each (`block-style-<name>`),
checked when the block at the caret has that style, then No block style (`block-style-none`). After a separator come the inline styles
(`inline-style-<name>`) and No text style (`inline-style-none`). A kind with no styles is left out. Labels are the host's. A host that
translates them gives `item.block-style-<name>` and `item.inline-style-<name>` in its message pack. These keys are not in the shipped catalog, because the names are the host's.

## Tests

`src/presets/presets.test.ts` covers the following:

- loading keeps only listed classes for the right tags;
- paste uses the same list, and nothing is kept without the plugin;
- bad names are warned about;
- the command sets, toggles and clears a style on paragraphs, cells, tables and lists;
- one undo step;
- Enter keeps the style;
- a paragraph made a heading drops a style that does not fit it;
- inline styles are read, written, pasted, set, toggled off and cleared;
- the menu.

The browser checks load a styled document in Chromium, Firefox and WebKit and check three things: the class is drawn on the element, the host's
stylesheet styles it, and the command sets it on the paragraph at the caret.
