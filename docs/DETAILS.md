# Collapsible sections

A collapsible section is written as `<details>` and `<summary>`. It has a summary that is always shown and content that can be
opened and closed. The core reads, keeps, draws and writes sections. The opt-in plugin `@rathkit/rte-core/details` adds the editing:
making and removing sections, opening and closing them, and the keys.

## The model

A section is a quote with `details` set to `"open"` or `"closed"`. Its first block is a paragraph, which is the summary; the blocks
after it are the content. Because a section is a quote, every edit that works in a quote also works in a section, with no new code in
the core. That keeps the core's growth small. The quote toggle (`block.quote`) does not treat a section as a quote: inside a section it
makes a quote in the section's content.

## HTML in and out

- `<details>` is read as a section. The `open` attribute says it is open; without it, the section is closed.
- The `summary` becomes the first paragraph. Blocks inside a summary (a heading, say) become its text. A section without a summary gets
  an empty one.
- `<summary>` outside a section only groups, as before.
- `details` and `summary` close an open paragraph, as they do in a browser.
- Other attributes and every event handler on either element are dropped (see [CONTENT-POLICY.md](CONTENT-POLICY.md)). The same rules
  apply in every content profile.
- Out: `<details open><summary>…</summary>…</details>`, with `open` only when the section is open.
- Markdown has no sections: the Markdown export writes a section as a quote.

## Nesting

Sections may be nested, in each other and in list items and table cells, wherever a quote may go. The content policy's depth limit
bounds how deep. This is the decision for 2.9: the model allows it at no extra cost, and HTML allows it too.

## The plugin

```js
import { details } from "@rathkit/rte-core/details";

createEditor({ element, plugins: [details()] });
```

| Command | What it does |
| --- | --- |
| `block.details` | With the caret outside a section: puts the selected blocks in a new open section with an empty summary, and moves the caret into the summary. Inside a section: takes the innermost section away, and its summary becomes a paragraph. `active` while the caret is in a section. Toolbar item `details`. |
| `details.toggle` | Opens or closes the section the caret is in, or the one at `{ path }`. `{ open: true }` or `{ open: false }` sets it. Closing the section the caret is in moves the caret to its summary. `value` is whether it is open. |
| `details.enter`, `details.backspace` | Behind the Enter and Backspace keys below. |

### Keyboard and mouse

| Key or action | Where | What happens |
| --- | --- | --- |
| Alt+Enter | anywhere in a section | opens or closes it |
| Enter | in the summary of a closed section | opens it, and the new line is the first line of its content |
| Enter | in an open summary | an ordinary Enter: the text after the caret goes to a new first line of the content |
| Enter | on an empty last paragraph of the content | leaves the section, as in a quote |
| Space | in a summary | types a space; it never opens or closes the section |
| Backspace | at the start of a summary | takes the section away |
| ArrowDown, ArrowUp | at a closed section | the caret goes past its hidden content, into the summary from below |
| Click | on the summary's text | puts the caret there |
| Click | on the marker | opens or closes the section |

Opening and closing is a change to the document, so it is one undo step and is saved. If the browser opens a section itself (its own
find in page does), the document follows. If the caret is put inside a closed section's content (find and replace, undo, a program),
the section is shown while the caret is there, and the document still says closed. It closes again when the caret leaves.

A section always keeps a summary first. If an edit leaves something else first (pasting a list over an empty summary), an empty summary
is put back in front. The repair is part of the same undo step.

## Limits

- Screen reader behavior is not verified. The summary is a real `<summary>`, so a browser exposes it as the section's button, named by
  its text. In an editable area, what each screen reader announces has to be checked with each one.
- Without the plugin, a section can still be edited, but the browser opens and closes it on a click, and that does not reach the
  document.
