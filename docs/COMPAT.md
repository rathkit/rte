# Compatibility packages

A compatibility package, `@rathkit/rte-compat-<name>`, lets a page that uses another editor start using this one without rewriting every call first. It takes that editor's settings object, builds our editor from it, and answers that editor's methods and events over ours. When the page has moved to ours fully, it drops the package.

This is for the time in between. It is not a promise to behave like the other editor: where the two differ, the table says so, in a note for each row.

The packages' source is under `packages/rte-compat-*`. The names of other products appear only there; everywhere else (this page, the changelog, a package list) only the package name is used.

## The packages

`@rathkit/rte-compat-core` holds the table format and the code every package shares. A package for each of these editors is built on it, in this repository:

`rte-compat-quill`, `rte-compat-tiptap`, `rte-compat-lexical`, `rte-compat-slate`, `rte-compat-plate`, `rte-compat-tinymce`, `rte-compat-draftjs`, `rte-compat-ckeditor`, `rte-compat-trix`, `rte-compat-editorjs`, `rte-compat-prosemirror`, `rte-compat-froala`, `rte-compat-toastui`, `rte-compat-jodit` and `rte-compat-summernote`.

Each package's own README says which documentation version its table was written against, what carries over, and where the documentation read had gaps.

## How a package works

Each package holds one table, written against one version of the other editor's documentation (named in the package). Every setting, method and event that documentation lists has a row with a name, a fit and a note:

| Fit | Meaning |
| --- | --- |
| `mapped` | The same behavior. |
| `approximated` | Close; the note says how it differs. |
| `ignored` | Accepted, with no effect here: the setting tunes something we do differently or not at all. The note says why. |
| `refused` | Not supported. A warning (or an error, with `strict: true`). A name that is in no row is refused too. |

A test in each package fails when the table and the list of documented names differ, and another runs every `mapped` and `approximated` row.

## Using one

```js
import { compat } from "@rathkit/rte-compat-<name>";

const instance = compat.mount(document.querySelector("#editor"), { /* the settings you already have */ });
instance.on("an-event-you-already-use", (...args) => { /* ... */ });
```

- `mount(host, options, { strict, onFinding })` replaces what is in `host` with our editor, built from the settings. The starting content is the host's own HTML when the settings give none.
- The instance has the other editor's methods by name. `instance.element` is our `<rte-editor>`, and `await instance.whenReady()` is our editor, for the day the page switches to our commands.
- `instance.plan.findings` lists what each setting came to. `strict: true` throws on anything `refused` or unknown, so a migration can be run until nothing is.
- `instance.surface.destroy()` takes the editor down and puts the host back as it was found.
- `coverage` on the package lists every row, so a team can see what it still depends on.

The styled interface (`<rte-ui>`) wraps the editor when the page has defined it; otherwise a plain `<rte-toolbar>` goes above it. Define the elements as in [ELEMENT.md](ELEMENT.md) and [UI.md](UI.md).

## What does not carry over

Behavior that depends on the other editor's own internals cannot: its document model (a method that returns or takes its native structure gets HTML or text here, or is `refused`), its plugin or extension API, and its look. Those rows say so. Content that was saved in the other editor's markup is read by the content policy ([CONTENT-POLICY.md](CONTENT-POLICY.md)); `rte-migrate` ([MIGRATE.md](MIGRATE.md)) shows what a stored document loses before you switch.

## Adding a package

See `packages/rte-compat-core` for the table format, and any existing package for the layout. A new package needs its name approved by the owner (the word check reads the approved names from a secret), a table for the whole documented surface, and the documented-names list the test compares it with (`src/documented.ts`). A table is written from that list: the rows with code are written by hand, and `classify` gives every other name a row from a short list of rules.
