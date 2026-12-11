# Images: what is allowed in, and how

The SVG cleaner is the `svg` entry point and the policy below is the `images` entry point; `createEditor()` from the `standard` entry has both. Without the svg plugin SVG images are refused.

Decided 2026-10-22.

## What gets in

- **Raster images** (PNG, JPEG, GIF, WebP, BMP) as `data:` addresses or as files. The first bytes must match the type the
  file claims. A declared type is never trusted.
- **SVG**, after the sanitizer in `svg.ts` has rewritten it. It is read with a case-preserving parser, reduced to an allow-list of
  elements, attributes and style properties, checked value by value, and written out again. No script, no event handlers, no
  links, no animation, no HTML, no `style` element, no `image`, no reference outside the picture. `use` may point only to
  something in the same picture, and not to anything that contains another `use` (copies of copies grow without limit); there
  can be at most 64. Input that cannot be read as well-formed XML, that declares entities, or that is over 256 KB, 4,000 elements
  or 32 levels deep is refused, not repaired.
- **Remote images** (`http`, `https`) are kept as addresses in the document. The editor never fetches them while pasting, and
  does not draw them unless the host passes `loadRemoteImages: true`. `Editor.remoteImages()` lists them.

Everything else is dropped: `file:` addresses (which would leak folder names), `data:` addresses of other types, and anything
with an address the URL policy refuses.

## How big a document can get

Embedding an image as base64 makes it a third larger and puts it in every save. So:

- With **no upload function**, a raster image is embedded only up to `maxInlineImageBytes` (512 KB by default). A larger one is
  left out, and `onImageRejected` is called with the reason (`too-large`), so the host can tell the person.
- With **`upload`**, pasted and dropped raster images, and images that arrive as data addresses inside pasted HTML, are
  handed to the host's function, which stores them on the host's own server and returns an address. Only the address goes in
  the document. Uploads of one paste run side by side. If the function fails or returns an address the policy refuses, that
  image is left out and `onImageRejected` is called (`upload-failed` or `unsupported`). (`uploadImage`, which only returns the address, still works but is deprecated and goes in 0.5.0. If both are given, `upload` is used and the conflict is reported once as `bad-option`.)
- SVG is always embedded (it is small and capped), never uploaded.
- `maxImageFileBytes` (20 MB by default) is the largest file the editor will read at all.

The editor ships no upload service. The function is the host's.

## Inserting by address

`image.insert` (`{ src, alt }`, and an Image button with a dialog in the styled interface) puts an image at the caret, replacing any selection.
The address goes through the same check as a pasted image: scripts, malformed data addresses and anything else the paste check refuses
are refused, and nothing changes. It is off in a code block. An address on another site is kept but not loaded unless the host passes
`loadRemoteImages: true`; the styled interface draws a dashed box in its place.

## Selecting, resizing and describing

A click on an image selects it, as does Shift+Right or Shift+Left over it (covered by the browser checks), and the styled interface outlines it. With the `images` plugin
installed, a handle appears on its bottom right corner; dragging it sets the width, shows a dashed guide while you drag, and changes the
document once, on release (one undo step). The handle is not part of the document and is absent in a read-only editor.

`image.update` (`{ alt, width, height }`) is the same change by command, and the Image properties button opens a dialog for it, which is the way to
set a size without a pointer. Sizes are whole numbers from 1 to 10000, as `300` or `"300px"`; other units are refused and nothing changes. Setting
a width alone drops the old height, so the picture keeps its proportions; an empty or `null` value clears that property. The description
(`alt`) is trimmed, and cleared when empty. The command is off unless exactly one image is selected, or the arguments name one with
`{ path, offset }`. The size is written as `width` and `height` attributes in HTML.

## Position and captions

`image.update` also takes `align` and `caption`; the Image properties dialog has a Position list and a Caption field.

- **Position** (`align`): `left` or `right` floats the picture to that side with text wrapping round it, `center` puts it on a line of its own
  in the middle, empty (or `null`) leaves it in the line. It is written as `style` on the `<img>` (`float: left; margin: 0 1em 0.5em 0;`,
  `float: right; margin: 0 0 0.5em 1em;`, `display: block; margin: 0 auto;`) and read back from the same, from `margin: auto` on a block, and
  from the old `align` attribute. Any other style on an image is dropped.
- **Caption** (`caption`): text, no formatting. A picture alone in its paragraph with a caption is written as
  `<figure><img …><figcaption>…</figcaption></figure>`; a `<figure>` with one picture and one caption is read the same way, with the
  figure's `text-align` as the paragraph's alignment. A captioned picture is placed by its paragraph (the alignment buttons), not by `align`.
  The caption is drawn under the picture and is not text of the document: the caret passes it, and it is changed in the dialog.
  With text beside the picture there is no place for a caption in HTML, so it is kept in a `data-caption` attribute on the `<img>`, read
  back from there, and shows again when the picture is alone in its paragraph.

## Uploading: progress, cancel and retry

`upload(file, { signal, onProgress })` is given a real `File` (a pasted or dropped data image is wrapped as `image.png`, `image.jpg`, and so on) and answers with `{ url, width?, height? }`. The second argument may be used or ignored:

```ts
images({
  upload: async (file, { signal, onProgress }) => {
    const res = await fetch("/rte/uploads", { method: "POST", body: file, headers: { "content-type": file.type }, signal });
    if (!res.ok) throw new Error((await res.json()).error.code);   // shown as the reason, and the upload can be retried
    onProgress(1);                                                  // 0 to 1; `fetch` cannot report how far it got, `XMLHttpRequest` can
    const { url, width, height } = await res.json();
    return { url, width, height };                                  // the size is optional; with it the page does not jump while the image loads
  },
});
```

- `signal` is aborted when the person cancels. Passing it to `fetch` stops the request. A function that ignores it still works: the editor stops waiting at once and puts nothing in if the answer comes later.
- `onProgress(fraction)` drives the progress bar. Values are clamped to 0 to 1 and anything that is not a number is ignored, as is anything after the abort. An upload that never calls it stays at 0.
- `url` goes through the same check as a pasted image address (a script address, or a data address of another type, is refused: nothing is inserted and `onImageRejected` gets `unsupported`). A relative address such as `/uploads/a.png` is accepted. `width` and `height` are written to the image as its size when they are whole numbers from 1 to 10000, and dropped otherwise.
- The deprecated `uploadImage(file, info, { signal, progress })` returns the address as a string and has no size; it is adapted to `upload` inside the editor.

**The commands.** `image.upload` takes `{ file }` (a `File` from a file input) and starts an upload; it returns `false` for a file that is not an image or is over `maxImageFileBytes` (and calls `onImageRejected`), and the bytes of the file must match its type, as for paste. `image.upload` also takes `alt` (a description) and `decorative` (an empty one), which are put on the image when it arrives. A raster image is sent with `upload`; an SVG, or any image when there is no `upload`, is embedded as paste does. When it is stored the image is inserted where the file was chosen or dropped, as one history step (see below). `image.upload` also takes `at` (`{ path, offset }`); without it, the place is the caret when the command runs. `image.upload.cancel` and `image.upload.retry` take `{ id }`.

**The list.** `commands.state("image.upload").value` is `{ uploads: ImageUpload[] }`, the same object until something changes, so a user interface can subscribe to it:

| Field | |
| --- | --- |
| `id` | Pass it to `image.upload.cancel` and `image.upload.retry` |
| `name`, `type`, `size` | The file |
| `progress` | 0 to 1 |
| `status` | `"uploading"`, or `"failed"` |
| `error` | Why it failed, in the words of the `Error` the function threw |

Files that are dropped are in the list while they are sent, so they can be cancelled too, and a failed one stays until it is retried or cancelled, as for `image.upload`. (A data image inside pasted HTML is also in the list while it is sent, but a failure there is reported (`upload-failed`) and removed, since the paste has nothing to retry.) A failed upload stays in the list until it is retried or cancelled (cancelling a failed one dismisses it). Every failure is also reported with `onImageRejected` and the warning `upload-failed`.

With `upload` set, the styled interface adds an Upload image button and a list of what is being sent (`docs/UI.md`). `lazyImages`, `fluidImages` and `requireAlt` can be given to the standard `createEditor` along with `upload`.

**Where the image goes.** The place is taken when the file is chosen or dropped (for a drop, where it was dropped), and followed through whatever is edited while it is sent: typing or deleting before it moves it along, and the person's own caret is left where it is. If the text around the place was replaced, or its paragraph removed, the image goes in at the caret; in a code block, or in a read-only editor, it is not inserted (the first is reported as `unsupported`). Several files started at one place go in one after the other, in the order they arrive. Dropping files does not wait for the uploads: SVG and embedded images go in at once, and raster images when they arrive. (Images inside pasted HTML still wait for all their uploads and go in with the paste.)

The reference server in `@rathkit/rte-server` is tested with exactly this flow over a real loopback connection (`packages/rte-server/src/loopback.test.ts`).

## Descriptions (alt text)

An image's description is its `alt`. An **empty** `alt` is meaningful: the image is decorative and a screen reader skips it. The editor keeps it (`alt=""` is read and written back), and tells it apart from an image that has no `alt` at all. `image.insert` and `image.update` take `decorative: true` to set it.

```ts
images({ requireAlt: true })
```

With `requireAlt`:

- Both image dialogs get a "Decorative image" box and will not close until there is a description or the box is ticked. The properties dialog's value also has `decorative`.
- `image.insert` returns `false` with neither a description nor `decorative: true`, and `image.update` returns `false` when it would clear the description without the mark.
- Pasted and dropped images still go in, since nothing can ask for a description at that moment. Each one without a description is reported with the warning `image-needs-alt`, so the host can ask. The words the dialogs say are `item.image.alt-needed` and `item.image-properties.alt-needed` (see `docs/LOCALIZATION.md`).

## Loading and small screens

Two options change how images are written when the document is read out as HTML (`getHtml`, copy). Both are off by default, so the HTML does not change until the host asks:

```ts
images({ lazyImages: true, fluidImages: true })
```

- `lazyImages` adds `loading="lazy" decoding="async"` to every `<img>`, so a page showing the HTML fetches images as they are scrolled to.
- `fluidImages` adds `max-width: 100%; height: auto;` to the image's `style` (after its position, when it has one), so it shrinks to fit a narrow screen. The `width` and `height` attributes stay, so the browser reserves the space before the image loads and the page does not jump. There is no `srcset`: the editor stores one address per image, and choosing sizes belongs to the host's upload service.

Plugins that write HTML themselves can read these from `engine.exportOptions` and pass them to `exportHtml(doc, separator, options)`.

## Moving and touch

An image can be dragged to another place in the text (all three engines). On a touch screen, tapping an image selects it and its corner
handle follows a finger (checked with touch events in Chromium). Dragging an image by touch is left to the browser.
