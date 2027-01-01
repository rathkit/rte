# Collapsible sections

A section has a summary that always shows, and content that opens and closes. It is saved as `<details>` and `<summary>`, so it also works on a page with no editor.

```js page:guide-sections
import { createEditor } from "@rathkit/rte-core/standard";
import { details } from "@rathkit/rte-core/details";

const element = document.querySelector("#editor");
const editor = createEditor({
  element,
  plugins: [details()],
  html: "<details open><summary>Shipping</summary><p>Two to four days.</p></details>",
});
```

From code, `block.details` makes or removes a section, and `details.toggle` opens or closes the one the caret is in.

## Keys and clicks

| Do this | Where | What happens |
| --- | --- | --- |
| Alt+Enter | anywhere in the section | opens or closes it |
| click the marker | the summary | opens or closes it |
| Enter | the summary | starts the first line of the content, and opens a closed section |
| Enter | an empty last line of the content | leaves the section |
| Backspace | the start of the summary | takes the section away and keeps the text |

## What to know

- **Open or closed is part of the document.** It is saved, and it can be undone.
- **Find and replace looks inside closed sections.** A section shows its content while the caret is in it, then closes again.
- **Sections can be nested,** in each other, in lists and in table cells.
- **A summary is plain text with formatting.** A heading inside one becomes its text.
- **Copying only part of a section** gives plain text, not a new section.
- **Markdown has no sections,** so they are exported as quotes.
- **Without the plugin,** a section still loads and can be edited, but people cannot open or close it.
- **Screen readers** are told that the section is a group with the summary's name. Inside the editor they are not told if it is open or closed, and this has not been tried by hand yet.
