# Recipe: accessibility notes

What the editor does for keyboard and screen reader users is audited in [ACCESSIBILITY.md](ACCESSIBILITY.md) and its limits are in
[KNOWN-ISSUES.md](KNOWN-ISSUES.md). This page is the other half: what the page around the editor has to do, because no editor can do it
for you. Each point below is checked in the recipe's test.

```html
<label id="note-label">Meeting notes</label>
<p id="note-hint">Press Escape, then Tab, to leave the editor.</p>
<div id="editor" aria-labelledby="note-label" aria-describedby="note-hint"></div>
<p id="note-status" role="status"></p>
<button id="send">Send</button>
```

```js page:accessibility
import { createEditor } from "@rathkit/rte-core/standard";

const status = document.querySelector("#note-status");
const editor = createEditor({
  element: document.querySelector("#editor"),
  html: "<p>Agenda</p>",
  maxLength: 20,
  // Say it when the limit is reached, once, not at every key.
  onMaxLength: () => { status.textContent = "The note is as long as it can be."; },
});
```

- **A name, always.** The editing surface is a text box with nothing in it but the person's words, so it needs a name: `aria-label`,
  or `aria-labelledby` pointing at a visible label (best, because speech-control users say what they see); the element and the
  framework wrappers take a `label` that does the same. Without one the element logs a warning. A `<label for>` does not work on a `<div>`, which is why the label above is tied by `aria-labelledby`.
- **A hint is a description.** `aria-describedby` is read after the name and the role, which is the right place for how to leave the editor
  and for the rules (a length, a format). Keep it short: it is read every time the editor takes the focus.
- **Tab can mean more than leaving.** In a list Tab indents, in a table it moves between cells, and Escape followed by Tab leaves in every case ([ACCESSIBILITY.md](ACCESSIBILITY.md)). Say so in the hint, as above, so
  nobody is stuck who does not know.
- **A status region for what is not in the text.** `role="status"` is a polite live region: set its text and a screen reader says it
  without moving the focus. Use it for a limit reached, a save that failed ([saving and loading](saving-and-loading.md)) and an upload
  that finished. Do not set it at every keystroke, and do not move the focus to it.
- **Errors by the field, in words.** The message of a form that is invalid is text next to the editor, tied by `aria-describedby`, with
  `role="alert"` when it appears, and the focus goes to the editor ([forms and validation](forms-and-validation.md)). Color alone is
  not a message.
- **Read-only is not disabled.** `readOnly` leaves the text readable, selectable and copyable and says so (`aria-readonly`); `disabled`
  takes it out of the tab order. Use read-only to show a document, and disabled only when the field is truly unavailable.
- **Themes and motion.** The presets meet WCAG 2.2 AA contrast, `high-contrast` goes further, the interface follows
  `prefers-reduced-motion` and forced colors, and a control is at least 24 px. A brand color of yours has to be checked again
  ([theming](theming.md)).
- **Test with the keyboard.** Put the mouse away and do the task: reach the editor, write, format, leave, send. It takes a minute and
  finds more than any tool. Then a screen reader, which this project has not been able to run for you; see the limits.
