# Recipe: an upload endpoint

The editor sends no file anywhere on its own. You give it one function, `upload`, and it calls that function for every image a person
chooses, drops or pastes. This page is both ends of it: a server that stores the image, and the function that sends it. The contract
between them is in [IMAGE-UPLOADS.md](IMAGE-UPLOADS.md), and the server's routes and errors are in [SERVER.md](SERVER.md).

<!-- live: rte/upload -->

## The server

`@rathkit/rte-server` has no dependencies and is a `(req, res)` handler, so it fits `http.createServer` and anything that can wrap one.
It reads the type from the file's first bytes (a PNG that says it is a GIF is refused), names the file itself, and enforces the size.

```js run:upload-server
import { createServer } from "node:http";
import { createRateLimiter, createRequestHandler, fileStorage } from "@rathkit/rte-server";

const handler = createRequestHandler({
  basePath: "/rte",
  storage: fileStorage("uploads"), // memoryStorage() for a test
  maxUploadBytes: 5_000_000,
  // Who may store and who may read. Images are read by <img> elements, which send no Authorization header, so reading is open here.
  authorize: (request, action) => action === "read" || request.headers.authorization === `Bearer ${process.env.RTE_TOKEN}`,
  rateLimit: createRateLimiter({ limit: 60 }),
});

const server = createServer(handler);
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${server.address().port}`;
```

- **Authorization is yours.** The handler asks `authorize(request, action)` before it does anything, with `"upload"` or `"read"`. Without
  the option every route is open, which is right for a test and wrong for anything else.
- **Where files go is yours too.** `fileStorage(folder)` writes one file per image under a name it makes (a random key and the extension of
  the type it found); anything with `put` and `get` can replace it, such as a bucket.
- **The answer** is `201` with `{ url, key, type, size }`, and `url` is what goes in the document.

## The function

```js run:upload-client
import { createEngine, exportHtml } from "@rathkit/rte-core";
import { images } from "@rathkit/rte-core/images";

// `origin` and `token` come from the page; here the page is the same Node process.
const token = "secret";
const upload = async (file, { signal, onProgress }) => {
  const response = await fetch(`${origin}/rte/uploads`, {
    method: "POST",
    body: file, // the file itself, not a form: the server reads the bytes
    signal, // the editor aborts it when the person cancels
    headers: { "content-type": file.type, authorization: `Bearer ${token}` },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error.code); // the editor shows the upload as failed and offers to try again
  onProgress(1);
  return { url: `${origin}${body.url}` }; // `width` and `height` too, if your server knows them: the page then keeps room for the image before it loads
};

const engine = createEngine();
engine.use(images({ upload }));
// `file` is a File the person chose.
engine.commands.run("image.upload", { file, alt: "A dot" });
```

On a page, the same function goes in the options: `createEditor({ element, upload })`, and the styled interface's Upload button, a dropped
file and a pasted image all call it.

- **A real `File`, always.** A chosen file arrives as it is, a pasted image as a `File` made from it; the function does not care which.
- **Progress** needs `XMLHttpRequest`; `fetch` has none for an upload. [IMAGE-UPLOADS.md](IMAGE-UPLOADS.md) has that version.
- **A failure stays in the list** until it is retried or cancelled, so a person never loses an image to a network error. Reject with an
  `Error` whose message is fit to show: it is the reason the person sees, and the editor also calls `onImageRejected` with `upload-failed`.

## What the server must not trust

The editor checks the type and size before it sends, and that is a courtesy: anyone can send to the route without the editor. The
server checks the bytes, the size and who is asking, and the HTML that mentions the image address is cleaned when it is stored
([CONTENT-POLICY.md](CONTENT-POLICY.md)).
