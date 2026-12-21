# Image uploads: the contract between the editor and your server

The editor ships no upload service. You give it one function; it calls that function for every raster image a person chooses, drops
or pastes, and puts the answer in the document. This page is the whole contract. How the interface looks is in [UI.md](UI.md), the
rest of the image policy is in [IMAGES.md](IMAGES.md), and a ready-made server is described in [SERVER.md](SERVER.md).

## The function

```ts
import type { ImageUploader } from "@rathkit/rte-core/images";

const upload: ImageUploader = async (file, { signal, onProgress }) => {
  const res = await fetch("/uploads", { method: "POST", body: file, signal, headers: { "content-type": file.type } });
  if (!res.ok) throw new Error((await res.json()).error.code);
  const { url, width, height } = await res.json();
  return { url, width, height };
};

createEditor({ element, upload });
```

```ts
type ImageUploader = (file: File, context: ImageUploadContext) => Promise<ImageUploadResult>;
interface ImageUploadContext { readonly signal: AbortSignal; readonly onProgress: (fraction: number) => void }
interface ImageUploadResult { readonly url: string; readonly width?: number; readonly height?: number }
```

## What the editor guarantees

- **A real `File`, always.** A chosen or dropped file is passed as it is. An image pasted as a data address inside HTML is wrapped as
  `new File([bytes], "image.png", { type })` (the extension follows the type), so the function has one shape to handle.
- **The bytes are sniffed first.** The first bytes must match the type the file claims, or nothing is sent and `onImageRejected` is
  called with `unsupported`. SVG is never uploaded: it is cleaned and embedded.
- **One call per file, side by side.** Several files are sent at once, not one after another.
- **Cancel aborts `signal`** and the editor stops waiting at once, even if your function ignores it; whatever it answers later is
  dropped and nothing is inserted. After the abort `onProgress` does nothing.
- **Retry calls the function again with the same `File`.** A failed upload stays in the list with your error's message as its
  reason, until it is retried or dismissed.
- **Progress** is a fraction from 0 to 1. Values outside that are clamped, anything that is not a finite number is ignored. A
  function that never calls it leaves the bar at 0. (`fetch` cannot report how far it got; `XMLHttpRequest` can.)
- **Where the image goes.** The place is taken when the file is chosen or dropped (where it was dropped) and followed through the
  edits made while it is sent. The person's own caret is not moved. If the place is gone, the image goes in at the caret; in a code
  block, or a read-only editor, it is not inserted. Each image is one history step.
- **What your answer must be.** `url` goes through the same check as a pasted image address: a script address, or a data address of
  another type, is refused (nothing is inserted, `onImageRejected` gets `unsupported`). A relative address such as `/uploads/a.png` is
  accepted. `width` and `height`, when they are whole numbers from 1 to 10000, are written to the image as its size, so the page does
  not jump while it loads; anything else is dropped. No `srcset` is made.
- **Errors.** Reject with an `Error`: its message is the reason shown to the person, the editor reports `upload-failed` and calls
  `onImageRejected` with `upload-failed` ([ERRORS.md](ERRORS.md)). Rejecting after a cancel is silent.

## What the host must do

- **Check on the server.** The editor's checks are for the person's benefit, not your security. Check the type (from the bytes), the
  size and who is asking on the server, as [SERVER.md](SERVER.md) shows.
- **Answer with an address that works for readers.** An address on another site needs that site to allow the page to show it.
  With `loadRemoteImages: false` (the default) the editor draws an absolute `http` or `https` address as a placeholder inside the
  writing area and loads nothing until you allow it; a relative address is loaded. Set `loadRemoteImages: true` if your uploads live
  on another origin.
- **CORS and cookies.** A request to another origin needs the server to allow it. The editor adds nothing to your request; send what
  your server needs (a token, `credentials: "include"`) from your function.
- **Send the size.** Reading it from the stored file (as the loopback server below does) is cheap and removes the layout shift.
- **Content security policy.** The editor makes no inline styles or scripts for this. The page needs `connect-src` for your upload
  address and `img-src` for the stored images.

## An `XMLHttpRequest` version, with progress

```ts
const upload: ImageUploader = (file, { signal, onProgress }) => new Promise((resolve, reject) => {
  const x = new XMLHttpRequest();
  x.open("POST", "/uploads");
  x.setRequestHeader("content-type", file.type);
  x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
  x.onload = () => (x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(new Error(JSON.parse(x.responseText).error.code)));
  x.onerror = () => reject(new Error("network"));
  signal.addEventListener("abort", () => x.abort());
  x.send(file);
});
```

## Moving from `uploadImage`

`uploadImage(file, { name, type, size }, { signal, progress })` returned the address as a string and still works, but is deprecated
and will be removed in 1.0. It reports one `deprecated` warning when the editor is set up. To move: take `name`, `type` and `size` from the `File`, rename `progress` to `onProgress`, and return
`{ url }` instead of the string. With both options set, `upload` is used and one `bad-option` warning is reported.

## The loopback server: the contract, executable

`tools/upload-server` is a small in-memory server the editor's own checks run against, over a real connection. It sniffs the type,
reads the size from the file, caps the body, and can be told to delay, fail or fail once on request, so it shows what a correct answer
looks like (`201 { url, width, height }`, and `{ error: { code } }` for a refusal). It is a test tool, not something to run in
production; the reference server for that is `@rathkit/rte-server` ([SERVER.md](SERVER.md)).

## Not in this contract

A hosted upload service, `srcset` and responsive sizes, thumbnails in the dialog, and the reference server's own checks (roadmap 4.7).
