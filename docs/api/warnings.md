---
title: "Warning codes"
description: "The codes a warning carries to onWarning, and what the editor does after each."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

A problem the editor carried on from is reported to `onWarning`, never thrown. The `code` is stable and can be switched on (see [Errors](ERRORS)).

| Code | Status | When | What happens |
| --- | --- | --- | --- |
| `plugin-failed` | stable | A plugin threw while starting, or in a command, a command's state, a paste handler, a paste transform, a file handler, a normalizer, a text trigger, a copy formatter, a container behavior, a recognizer, the SVG cleaner, or its page part | The call was skipped; a plugin that failed to start was taken away with everything it had added |
| `plugin-rejected` | stable | A plugin in the `plugins` option could not be added: its id was taken, or it needs a plugin API this editor does not have | That plugin was left out; the others were added |
| `plugin-message` | stable | A plugin called `host.editor.warn(message)` | Nothing; the message is passed on |
| `key-conflict` | stable | Two plugins claimed one key | The second binding was not made |
| `content-too-long` | stable | Markup or pasted text was longer than `maxInputLength` | Nothing was read |
| `content-unreadable` | stable | The reader failed on markup for a reason inside it | The content was left out |
| `copy-failed` | stable | Copying to the clipboard failed (Copy as Markdown) | Nothing was copied |
| `upload-failed` | stable | The `upload` (or `uploadImage`) function threw or rejected | The image was left out (and `onImageRejected` was told) |
| `image-needs-alt` | stable | An image was pasted or dropped without a description while `requireAlt` is on | The image was added; ask the person for its description (or to mark it decorative) |
| `bad-option` | stable | An option cannot be used (an unknown content profile, a depth that is not a whole number of at least 1) | The profile's value was used |
| `missing-label` | stable | `<rte-editor>` has no `label`, `aria-label` or `aria-labelledby`; or a dialog given to `createDialog` in `@rathkit/rte-headless` has no `aria-label` or `aria-labelledby` | Nothing; it has no accessible name until one is given |
| `late-options` | stable | `options` was set on `<rte-editor>` after it was connected | Nothing; they have no effect |
| `listener-failed` | stable | Your `change`, `focus`, `blur` or `selection` listener, a `subscribe` listener or a `select` callback threw | The listener was skipped; the others still ran |
| `unsupported-browser` | stable | The browser lacks a platform feature the editor needs (it is below the support window in [SUPPORT.md](SUPPORT.md)); the message names what is missing | Nothing; the editor starts, but how it behaves is not promised. `missingFeatures()` from `@rathkit/rte-core/dom` asks the same question before an editor is made |
| `large-document` | experimental | The document has more than 50,000 top-level blocks, the size the editor is held to (loading and scrolling stay within budget at 50,000 paragraphs, see [MEASUREMENTS.md](MEASUREMENTS.md)). Made once each time a document grows past it, not on every edit | Nothing; the editor carries on, and loading and editing slow down in step with the size |
| `deprecated` | stable | An option or feature that is deprecated was used (today: `uploadImage`). Made once when the editor is set up, never again for the same use. See "Support, deprecation and version policy" in [RELEASING.md](RELEASING.md) | Nothing; it keeps working until the release the message names |
