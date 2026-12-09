# Upgrading a textarea

`upgrade` turns a `textarea`, or an element that already holds HTML, into the standard editor, and turns it back again. Use it on a
page whose forms exist already: nothing about the form has to change.

```html
<form method="post">
  <label for="body">Body</label>
  <textarea id="body" name="body" required>&lt;p&gt;Hello&lt;/p&gt;</textarea>
  <button>Send</button>
</form>
```

```ts
import { upgrade } from "@rathkit/rte-core/upgrade";

const handle = upgrade(document.querySelector("#body")!);
handle.editor.focus();
// later
handle.destroy();
```

It takes the options of `createEditor` from `@rathkit/rte-core/standard` (all but `element` and `html`), and returns:

| | |
| --- | --- |
| `editor` | the editor, for commands, events and plugins |
| `element` | the writing area |
| `sync()` | writes the document into the textarea now; only needed to read it in the same turn as an `editor.setHtml` |
| `destroy({ revert })` | takes the editor away. The textarea or element keeps the document; with `revert: true` it gets its starting content back |

A textarea has to be inside an element when it is upgraded. Upgrading the same element twice returns the first handle. There is no toolbar: add one with `<rte-toolbar>`, `@rathkit/rte-ui`
or your own controls over `editor.ui`.

## What a textarea keeps

The textarea stays where it is in the form, out of sight, and the writing area is put before it.

| | |
| --- | --- |
| Value | the document as HTML, written after every edit, and `""` when the document is empty. A value nobody edited is submitted exactly as it arrived |
| `textarea.value = html` | replaces the document, as it replaces the text of a field. Reading it gives the current document |
| `name`, `form` | untouched: the form submits the textarea as before |
| `required` | an empty document is invalid. The browser stops the submit, the writing area takes the focus and is marked `aria-invalid` |
| `maxlength` | the most characters of text (not of HTML) the editor accepts |
| `disabled`, `readonly` | followed, also when set later and when a `fieldset` around the field is disabled |
| `placeholder`, `autofocus`, `spellcheck`, `rows` | carried over to the writing area (`rows` as its least height) |
| Labels | `label for` and a wrapping `label` name the writing area and focus it; `aria-label`, `aria-labelledby`, `aria-describedby`, `title`, `dir` and `lang` are copied |
| Events | `input` on every edit and `change` when focus leaves a changed field, sent from the textarea |
| `form.reset()` | goes back to the starting content |

An option you pass wins over the matching attribute at the start; `disabled: true` or `readOnly: true` also stays in force later.

## An element with HTML

Anything that is not a textarea is edited in place: its content is read, cleaned by the [content policy](CONTENT-POLICY.md) and
becomes the editor. It is not a form field. `destroy()` leaves the element's own attributes as they were found, with the cleaned
document inside.

## Limits

- The value of a textarea is read as HTML. A field holding plain text with line breaks should be turned into paragraphs by the
  page before it is upgraded.
- A value nobody edited, or one set by a script, is submitted as it was given, not as the editor read it. What the editor drops
  by its content policy is still in that value, so clean HTML on the server as for any field.
- A `maxlength` counts what the editor counts, so check the length of the HTML on the server.
- `minlength` is not enforced.
- A label with no `id` is given one, which stays after `destroy()`.
- A custom message from `setCustomValidity` on the textarea still blocks the submit; the editor does not show it itself.
- Styles written for `textarea` do not apply to the writing area; style `[data-rte-upgraded]`.
