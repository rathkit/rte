# Links, anchors and heading ids

What a link can carry, how links are made, edited, opened and removed, and how a link can lead to a place in the same document.
The model, the reading and the writing are in the core; the rest comes with `@rathkit/rte-core/linking`, which is in the standard
editor (`createEditor({ linking: false })` leaves it out).

## A link

A link has an address (`href`) and can also have:

| Part | In HTML | Notes |
| --- | --- | --- |
| New tab | `target="_blank"` | Written with `rel="noopener noreferrer"`, so the new page cannot reach back to this one. |
| Title | `title` | Words a browser shows as a tip. |
| Link types | `rel` | Only `nofollow`, `sponsored`, `ugc` and `external` are kept; others are dropped when read. `noopener noreferrer` are written with a new tab and are not stored. |

Two links side by side are one link only when all of these are the same. A round trip through HTML changes nothing.

## The address check and the scheme policy

The schemes a link may use are the editor's content policy (`content.linkSchemes`, see [CONTENT-POLICY.md](CONTENT-POLICY.md)):
`http`, `https`, `mailto` and `tel` by default, fewer in the `strict` profile, more in `loose`. Relative addresses and `#places` are
always allowed. The `link.set` command reads the new link the same way the editor reads any HTML, so it refuses exactly what loading
or pasting would drop. The dialog checks the address against the same list before anything runs and says what is wrong next to the
field ("Address is not an address this editor allows."). An address that starts with `www.` gets `https://` in front.

## Making, editing and removing a link

- **The link dialog** (toolbar `link`): Address, Or a place in this document, Text, Title, Relationship (rel), Open in a new tab.
  - With text selected, the link goes on that text. The Text field starts with the selected words; change them and the new words
    replace the selection, carrying its formatting; leave them and formatting inside the selection is kept.
  - With the caret inside a link, the dialog shows that link and edits all of it.
  - With the caret anywhere else, a new link is put in at the caret, with the Text as its words (its address when Text is empty).
  - A selection that crosses paragraphs is linked as it is; the Text field is ignored there.
- **`link.set`** takes `{ href, text?, title?, rel?, newTab? }`. Its state value is `{ href, newTab, title, rel, text }` for the
  selection (`href` is "" when there is no link). It is not available in a code block.
- **Remove** (toolbar `unlink`, `link.remove`): from a caret inside a link the whole link goes; on a selection, the link goes from
  the selected text.
- **Typing an address** followed by a space makes it a link (the `autoformat` plugin).
- **Pasting an address** on its own at the caret puts it in as a link; pasted over selected text it links that text instead of
  replacing it, keeping its formatting (`linking`, on unless `pasteLinks: false`). Only a single `http`, `https` or `mailto` address
  does this, and not in a code block; anything else pastes as usual.
- There is no small edit bubble at a caret in a link: the link dialog, the open-link button and remove link are the ways to edit,
  open and remove it from there.

## Opening a link

`link.open` (toolbar `link-open`, or Ctrl+click, Cmd+click on Apple systems, on a link in the editor) opens the link at the caret.
An address outside the document opens in a new tab with `noopener,noreferrer`; give `openLink` to the plugin to do something else.
A `#place` in the document moves the caret there instead.

## Anchors and heading ids

A paragraph or heading can have an id, its anchor: `<h2 id="setup">`. It is kept when the document is loaded and written back
out. An anchor written as an empty link, `<a id="x"></a>` or the old `<a name="x"></a>`, becomes the id of the paragraph or heading
it is in (if that has none). An id starts with a letter and has only letters, digits, `-` and `_`, at most 80 characters; ids
starting with `fn-` or `fnref-` belong to footnotes. Others are dropped when read. Ids are never put on the page inside the editor,
where they could clash with the page's own.

- **Pasted content brings no ids** (`keepIds: false` for paste): another page's anchors mean nothing here. So cutting and pasting a
  heading loses its id, and a link to it then leads nowhere.
- **The anchor dialog** (toolbar `anchor`, `anchor.set` with `{ id }`) names the paragraph or heading at the caret; an empty name
  takes the anchor away. A name in use elsewhere, or not a valid name, is refused with the reason next to the field.
- **Heading ids.** Every heading has an id a link can use: its stored one, or one made from its words (lower case, accents off,
  other characters made `-`, `-2` and so on added when taken). When a link in the document points to a heading by the id it would
  be given, that id is stored on the heading in the same undo step, so changing the heading's words later keeps the link working.
  With `linking({ headingIds: true })` every heading gets its id stored once the caret has left it, for links from outside the
  document; the heading being typed in is left alone, so it does not get the id of its first letter.
- **One id once.** When an edit leaves the same id twice (a heading split in the middle keeps it on the first half; a paragraph
  copied in code), the first in the document keeps it.
- **Places to link to.** `anchor.targets` reports the headings and anchors as choices (`#id` and the words); the link dialog shows
  them in "Or a place in this document", and choosing one fills the address. Running it with an id moves the caret there.
- **Table of contents.** `tableOfContents(doc)` from `@rathkit/rte-core/linking` returns `{ level, text, id }` for each heading,
  read from the model alone, so it runs on a server too; `anchorTargets(doc)` returns every place, with whether its id is stored.
  An id that is not stored is not in the HTML, so before writing out a document whose contents list links to its headings, store
  them with `withHeadingIds(doc)` (or use `headingIds: true`).

## Limits

- The repairs (storing a heading id a link points to, removing a repeated id, `headingIds`) run after an edit. A document that is
  loaded and written out with no edit between is written as it came.
- A link that points to a `#place` that does not exist costs a look over the document's headings on each edit.
- Removing the anchor of a heading that a link in the document points to does not hold: the link keeps it.
