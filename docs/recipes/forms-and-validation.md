# Recipe: forms and validation

`<rte-editor>` is a form-associated custom element: it takes part in a `<form>` the way a text field does. It submits its HTML under its
`name`, resets to its starting content with the form, is restored after Back, honors `disabled`, and with `required` an empty document is
invalid (`validity.valueMissing`). This page uses that for a form with a required body and a message of your own.

<!-- live: rte/forms -->

```html
<form id="post" novalidate>
  <label for="body">Body</label>
  <rte-editor id="body" name="body" required label="Body"></rte-editor>
  <p id="body-error" role="alert" hidden>Write something before you send.</p>
  <button>Send</button>
</form>
```

```js page:forms
import "@rathkit/rte-element/define";

const form = document.querySelector("#post");
const field = form.elements.body;
const message = document.querySelector("#body-error");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // The form is `novalidate`, so the browser draws nothing and the check is ours.
  message.hidden = field.validity.valid;
  if (!field.validity.valid) return field.focus();
  await fetch("/api/posts", { method: "POST", body: new FormData(form) });
});

// Take the message away as soon as the document stops being empty, and say it again when it is empty after the person has tried.
field.addEventListener("input", () => { if (!message.hidden && field.validity.valid) message.hidden = true; });
```

- **`novalidate` and your own message.** Without it the browser stops the submit and shows its own bubble on the field. The bubble
  needs a focusable control to point at; the editing surface is one, but the engines word, place and time it differently, and Firefox
  also logs a console message when the invalid control is not focusable at that moment. With `novalidate`, `checkValidity()` and
  `validity` still work, the message is yours (in your language, in your style), and `role="alert"` makes it speak.
- **Move the focus to the editor.** `field.focus()` puts the caret in the editing surface, so a keyboard user is where the problem is.
- **What is submitted** is the editor's HTML, the same string `getHtml()` gives, under the element's `name`. A server must clean it
  before it stores it ([CONTENT-POLICY.md](CONTENT-POLICY.md)); a `required` check in the browser is a courtesy, not a rule.
- **Reset and restore.** `form.reset()` goes back to the content the editor started with, and is not reported as a change.
- **Length.** `maxlength` refuses typing and pasting past it, so there is no invalid state for it; a count is for you to show.

For a framework's own form handling, see [the React, Vue, Svelte, Angular and jQuery wrappers](EVENTS.md#where-each-one-is-per-package);
Angular's `ngModel` and reactive forms are in `@rathkit/rte-angular/forms`.
