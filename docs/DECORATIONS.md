# Range decorations

Highlight stretches of text without changing the document: comment threads, review notes, spelling or search results. Each highlight
stays on its words while people edit. The highlights are never part of the document: not in the saved HTML, not in the undo history.

**Experimental:** this API can still change until the plugin API is frozen.

## Setup

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { decorations } from "@rathkit/rte-core/decorations";

const marks = decorations();                       // one for each editor
const editor = createEditor({ element, html, plugins: [marks] });
const comments = marks.layer("comments");          // the name is also the CSS highlight name
```

```css
::highlight(comments) { background-color: #fff0b3; }
```

Highlights are drawn with the browser's custom highlights, so a style can set text color, background, underline and shadow, and
nothing else. A browser without them draws nothing; positions still work.

## A layer

| Call | What it does |
| --- | --- |
| `set(id, from, to)` | Highlight the text between two positions (`{ path, offset }`) under `id`, replacing what the id had. `false` for an empty range or one outside the document. |
| `get(id)` | `{ from, to }`, or `null` when there is no such id or its text is gone. |
| `at(position)` | The ids whose highlight holds this position, both ends included: use it to open a thread on click. |
| `delete(id)` | Take it away for good; undo does not bring it back. |
| `save(id)` | The highlight as plain data to store, or `null` when its text is gone. |
| `restore(id, saved)` | Put a saved highlight back on its words. `false` when they cannot be found, and then nothing changes. |
| `subscribe(listener)` | Called once per turn with the ids that edits moved, lost or brought back. Your own calls are not reported. |

`editor.selection` gives positions: `comments.set("c1", editor.selection.anchor, editor.selection.focus)`.

## How a highlight behaves

| When | Result |
| --- | --- |
| Typing or deleting inside it | It grows or shrinks |
| Typing right before or right after it | It does not grow |
| A paragraph is split or joined inside it | It spans both parts |
| A whole block moves | It moves with the block |
| Words are cut or dragged elsewhere | It is lost |
| All of its text is deleted or typed over | It is lost: `get` returns `null`, nothing is drawn, the id is kept |
| Undo or redo | It is where it was in that version, including one that had been lost |
| The whole document is set again | Highlights on text that is still there stay |
| Two changes in one paragraph at once | Text between them keeps its highlight |

## Saving and loading

Positions alone do not survive writing the document out and reading it back: a trailing space is trimmed and an empty paragraph in a
table cell is dropped. Store what `save` returns, next to the document, and give it to `restore` after loading.

```js
comments.subscribe((changed) => {
  for (const id of changed) {
    const saved = comments.save(id);
    if (saved) store(id, saved);                   // null: the words are gone, keep what you had
  }
});
// later, after the document is loaded
for (const [id, saved] of stored) if (!comments.restore(id, saved)) showAsDetached(id);
```

`restore` looks for the words together with some of the text around them, and takes the best match nearest the saved place. When
the text around them has changed, it takes them only if they are still exactly at the saved place. It does not settle on other words.

## In a plugin of your own

Take the decorations plugin as an argument, so you need only its types: `packages/rte-core/src/comments.sample.ts` is a complete
example. A plugin that works out its own ranges, as find does, does not need the decorations plugin at all: its page part draws with
`host.highlight(name, ranges)` (see [PLUGINS.md](PLUGINS.md)).

## Limits

- Screen readers do not announce CSS highlights. If a highlight carries meaning, say it another way too.
- Without a page (the engine on its own), highlights follow edits when you read them and once per turn, so several changes made
  together are compared as one, and undo is only exact for versions that were read. In a page every change is followed.
- A restored highlight can pick the wrong one of two identical passages with identical surroundings.
- Changes are found by comparing the document before and after. Among repeated characters an edge can be one repetition off. When a
  word is replaced by a similar one by something other than a person at the keyboard, the highlight on it is lost, not moved to the
  letters they share. A very large rewrite at once (more than a thousand characters different) can lose highlights in the rewritten part.
- A layer draws at most 2000 highlights.
