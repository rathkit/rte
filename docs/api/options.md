---
title: "Options"
description: "Every option the standard editor takes, with its type and whether it is stable."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

What `createEditor` takes, and so `<rte-editor>`, the framework wrappers and the compat packages. Each option is `stable` or `experimental`: see [Stability](STABILITY).

| Option | Status | What it does | Type |
| --- | --- | --- | --- |
| `element` | stable | The element the editor is drawn in. | `readonly element: HTMLElement` |
| `html` | stable | The starting document as HTML. | `readonly html?: string` |
| `pasteHandlers` | experimental | Functions that see a paste before the editor reads it: the first to return blocks takes the paste. | `readonly pasteHandlers?: readonly PasteHandler[]` |
| `readOnly` | stable | No edits; the page can still be focused, selected and copied from. | `readonly readOnly?: boolean` |
| `disabled` | stable | Read-only, and also out of the tab order and not focusable: for a field that does not apply now. | `readonly disabled?: boolean` |
| `loadRemoteImages` | stable | Draw remote (`http`, `https`) images. | `readonly loadRemoteImages?: boolean` |
| `onUnhandledInput` | experimental | Called with the `inputType` of input the editor does not handle. | `readonly onUnhandledInput?: (inputType: string) => void` |
| `plugins` | stable | Plugins to add: lists, for one (`@rathkit/rte-core/lists`). | `readonly plugins?: readonly Plugin[]` |
| `placeholder` | stable | A hint shown while the document is empty. | `readonly placeholder?: string` |
| `maxLength` | stable | The most text the document may hold, in characters. | `readonly maxLength?: number` |
| `onWarning` | stable | Told about problems the editor carried on from (a plugin that threw, content that was refused): see docs/ERRORS.md. | `readonly onWarning?: (warning: Warning) => void` |
| `content` | experimental | What is kept and dropped when HTML is read: a profile and single choices on top of it. | `readonly content?: ContentOptions` |
| `onMaxLength` | stable | Called when an edit is refused for being past `maxLength`, with the limit and what the length would have been. | `readonly onMaxLength?: (info: { readonly limit: number; readonly wouldBe: number; }) => void` |
| `spellcheck` | stable | Whether the browser checks spelling here. | `readonly spellcheck?: boolean` |
| `autofocus` | stable | Put the caret in the editor when it is made. | `readonly autofocus?: boolean` |
| `messages` | experimental | The words the writing area says to assistive technology, by the ids in `CONTENT_MESSAGES` (`content.notes`, `content.done`, `content.footnote`); the others are said in English. | `readonly messages?: Readonly<Record<string, unknown>>` |
| `mode` | stable | For a field that is not a whole document: `inline` text with line breaks, a `single-line`, or `plain` text. | `readonly mode?: Mode` |
| `lists` | stable | Options for lists, or `false` to leave lists out. | `readonly lists?: ListsOptions \| false` |
| `autoformat` | stable | Options for the typed shortcuts (headings, quotes, bold and the rest, links), or `false` to leave them out. | `readonly autoformat?: AutoformatOptions \| false` |
| `find` | stable | `false` to leave find and replace out. | `readonly find?: false` |
| `tables` | stable | Options for tables, or `false` to leave tables out. | `readonly tables?: TablesOptions \| false` |
| `footnotes` | stable | Options for footnotes, or `false` to leave them out. | `readonly footnotes?: FootnotesOptions \| false` |
| `linking` | stable | Options for anchors, heading ids, opening links and pasting an address over text, or `false` to leave them out. | `readonly linking?: LinkingOptions \| false` |
| `upload` | stable | Stores an image on the host's own server and returns its address, and optionally its size. | `readonly upload?: ImageUploader` |
| `uploadImage` | experimental | Stores an image and returns its address. | `readonly uploadImage?: (file: Blob, info: { readonly name: string; readonly type: string; readonly size: number; }, control: UploadControl) => Promise<string>` |
| `maxInlineImageBytes` | stable | Largest raster image, in bytes, that is embedded when there is no `uploadImage`. | `readonly maxInlineImageBytes?: number` |
| `maxImageFileBytes` | stable | Largest image file that is read at all, in bytes. | `readonly maxImageFileBytes?: number` |
| `lazyImages` | stable | Writes `loading="lazy" decoding="async"` on exported images, so a page that shows the HTML loads them as they are scrolled to. | `readonly lazyImages?: boolean` |
| `fluidImages` | stable | Writes `max-width: 100%; height: auto;` on exported images so they shrink to fit a narrow screen. | `readonly fluidImages?: boolean` |
| `requireAlt` | stable | Makes the image dialogs, and the `image.insert` command, need a description, or the "Decorative image" box (an empty `alt`, which tells a screen reader to skip it). | `readonly requireAlt?: boolean` |
| `onImageRejected` | stable | Called when an image is left out, with the reason, so the host can tell the person. | `readonly onImageRejected?: (info: { readonly reason: "too-large" \| "unsupported" \| "upload-failed"; readonly type: string; readonly size: number; }) => void` |

The options of each optional plugin (tables, lists, images and the rest) are on the page of its entry point, in the package page for `@rathkit/rte-core`.
