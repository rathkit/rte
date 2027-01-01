# Read-only and disabled

Use **read-only** to show a document people can read, select and copy. Use **disabled** to switch the field off: it cannot be focused, and a form does not send it.

```js page:guide-read-only
import { createEditor } from "@rathkit/rte-core/standard";

const element = document.querySelector("#editor");
const editor = createEditor({ element, html: "<p>Hello</p>", readOnly: true });

editor.setReadOnly(false); // people can edit
editor.setDisabled(true); // switched off
```

| | Read-only | Disabled |
| --- | --- | --- |
| Can be edited | no | no |
| Can be reached with Tab | yes | no |
| Text can be selected and copied | yes | with the mouse only |
| Sent with a form (`<rte-editor>`) | yes | no |
| Screen readers are told | `aria-readonly` | `aria-disabled` |

## Where to set it

| | Read-only | Disabled |
| --- | --- | --- |
| `createEditor` | `readOnly`, `setReadOnly()` | `disabled`, `setDisabled()` |
| `<rte-editor>` | the `readonly` attribute | the `disabled` attribute, or a disabled `<fieldset>` |
| React, Vue, Angular, Svelte | `readOnly` | `disabled` |
| jQuery | `readOnly` option | `disabled` option |

In all but jQuery, changing the value later takes effect at once. An Angular form control's disabled state sets it too.

## What to know

- **Everything a person can do is refused:** typing, paste, drop, shortcuts, toolbar buttons, undo, checkboxes, and resizing tables and images.
- **Your code can still replace the document,** with `setHtml`, `value` or a form reset.
- **Undo history is kept,** and works again when editing is back.
- **`editor.readOnly` is true in both states.** `editor.disabled` tells them apart. After `setDisabled(false)` the editor goes back to the read-only setting it had.
