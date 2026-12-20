# The reference server

`@rathkit/rte-server` is a reference server for the editor, on `node:http` with no dependencies. It does three things a page cannot
do for itself: it stores uploaded images, it checks whether a link answers, and it cleans an HTML value before the host stores it.
It is a reference to build on, not a hosted service: Rathkit runs no server for the editor, and nothing in the editor calls one
unless the host passes a function that does.

This page is the contract: the routes, what they take and return, the limits, and what the host must supply. The editor side and the
server side are both written against it.

Decided 2026-11-20 (roadmap item 4.7).

## The pieces

| Export | What it is |
| --- | --- |
| `createRequestHandler(options)` | A `(req, res)` handler for `http.createServer` with the routes below |
| `fileStorage(folder)`, `memoryStorage()` | Where uploads are kept; any object with `put` and `get` (`UploadStorage`) will do |
| `checkLink(url, options)` | The link checker on its own, for a host that has its own routes |
| `isPublicAddress(address)` | The address rule the link checker uses |
| `sniffImageType(bytes)`, `RASTER_TYPES` | The image types accepted, read from the bytes |
| `createRateLimiter(options)` | A simple `rateLimit` hook, in memory, for one process |
| `cleanHtml(html, options)` from `@rathkit/rte-server/clean` | The clean-up of an HTML value before it is stored |
| `inspectHtml(html, options)`, `compareProfiles(html)` from `@rathkit/rte-server/migrate`, and the `rte-migrate` command | A report of what the editor would drop from stored HTML, per profile, and the command that writes it ([MIGRATE.md](MIGRATE.md)) |

`@rathkit/rte-core` is an optional peer: the SVG cleaner (`sanitizeSvg` from `@rathkit/rte-core/svg`) and `/clean` come from it.
The main entry point does not import it.

## Routes

Every route is under `basePath` (default none). A route whose feature is off answers 404.

| Route | What it does | Off when |
| --- | --- | --- |
| `POST /uploads` | Stores an image and returns its address | no `storage` |
| `GET /uploads/{key}`, `HEAD /uploads/{key}` | Serves a stored image | no `storage`, or `serveUploads: false` |
| `POST /link-check` | Checks a link | `linkCheck` not set (default off) |
| `OPTIONS` on any of them | The CORS preflight | |

### `POST /uploads`

The request body is the file itself, not a form: `Content-Type` is the image's type and the body is its bytes. Forms
(`multipart/form-data`) are not read; a page sends a `Blob` or `File` as the body of `fetch` and the browser sets the length.

```http
POST /uploads HTTP/1.1
Content-Type: image/png
Content-Length: 4096

<the bytes>
```

- **Types.** `image/png`, `image/jpeg` (`image/jpg` is read as it), `image/gif`, `image/webp` and `image/bmp`, the raster types the
  editor keeps ([IMAGES.md](IMAGES.md)). `imageTypes` narrows the list. The first bytes must be that type: a PNG sent as
  `image/gif`, HTML sent as `image/png`, or a body with no type is refused. The declared type is never trusted on its own, and the
  type of the stored file is the one the bytes show.
- **SVG** (`image/svg+xml`) is accepted only when the host passes `sanitizeSvg`. The body must be UTF-8 and at most 256 KB; it goes
  through the cleaner and the cleaned copy is what is stored. SVG the cleaner refuses (not well-formed, declares entities, over its
  limits, not an `svg` element) is refused. The editor itself embeds SVG rather than uploading it, so this route only sees SVG
  from other callers.
- **Size.** At most `maxUploadBytes`, default 20,000,000 bytes (the editor's own `maxImageFileBytes`). A `Content-Length` over it is
  refused before any of the body is read. A body sent in chunks, without a length, is counted as it arrives and refused as soon as
  it passes the limit; the server then closes the connection, so the sender may see the connection close instead of the answer.
  An empty body is refused.
- **Names.** The server names every file: 32 hex digits (128 random bits), a dot and the extension of the type it found (`png`,
  `jpg`, `gif`, `webp`, `bmp`, `svg`). A file name, a header or a query from the client never becomes part of a path. A file is
  written once and never replaced.

The answer is `201 Created` with JSON:

```json
{ "url": "/uploads/0f3c9a1e6b2d4c8f9a7e5d3b1c0a2f4e.png", "key": "0f3c9a1e6b2d4c8f9a7e5d3b1c0a2f4e.png", "type": "image/png", "size": 4096 }
```

`url` is what goes in the document. By default it is the route below, relative to the page's site; `publicUrl(key)` gives another
(an absolute address, or the address of another server that serves the same folder). The editor checks the address it is given as
it checks any image address.

### `GET /uploads/{key}`

Serves a stored file, or 404. Only a key in the form above names a file; anything else (`..`, `%2e%2e%2f`, `%2f`, a backslash, a NUL,
capital hex digits, a subfolder) is a 404 before the storage is asked, and `fileStorage` checks the key and the resolved path again.
The answer carries:

| Header | Value |
| --- | --- |
| `Content-Type` | the type it was stored as |
| `X-Content-Type-Options` | `nosniff` |
| `Content-Security-Policy` | `default-src 'none'; style-src 'unsafe-inline'; sandbox`, so an SVG opened on its own runs nothing |
| `Content-Disposition` | `inline; filename="<key>"` |
| `Cache-Control` | `public, max-age=31536000, immutable` (a key never names other bytes) |

A host that serves the folder from another server sets `serveUploads: false` and should send the same headers there.

### `POST /link-check`

Off unless `linkCheck` is `true` or an options object. The body is JSON, at most 8 KB: `{ "url": "https://example.com/page" }`.
The answer is always 200 with the result (an error status is for a bad request, not for a broken link):

```json
{ "url": "https://example.com/page", "ok": true, "status": 200, "finalUrl": "https://example.com/page", "redirects": 0, "reason": "ok" }
```

| `reason` | Meaning |
| --- | --- |
| `ok` | The last answer was a 2xx status |
| `http-error` | The last answer was another status (`status` says which) |
| `invalid-url` | Not http or https, has a user name or password, cannot be read, or longer than 2048 characters |
| `blocked` | A port that is not allowed, or an address that is not public, at any hop |
| `timeout` | The whole check took longer than the deadline |
| `too-many-redirects` | More redirects than `maxRedirects` |
| `unreachable` | The name does not resolve, the connection failed, or the answer's headers were over 16 KB |

`status` and `finalUrl` are null when there was no answer.

#### How the link checker keeps to the public network

A link checker fetches addresses that people type, so without care it can be pointed at the server's own network. The rules:

- Only `http` and `https`, without a user name or password, on ports 80, 443, 8080 and 8443 (`ports` changes the list).
- A host name is resolved first, and **every** address it resolves to must be public, or the link is `blocked`. The connection is
  then made to exactly those addresses (the resolver is not asked a second time), so a name that answers differently the second time
  cannot get through. An address written as a number is checked the same way, in any spelling the address parser accepts
  (`127.1`, `0x7f.1`, `2130706433`, `[::ffff:127.0.0.1]`).
- Not public: `0.0.0.0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16` (cloud metadata among it), `172.16/12`, `192.0.0/24`,
  `192.0.2/24`, `192.88.99/24`, `192.168/16`, `198.18/15`, `198.51.100/24`, `203.0.113/24`, multicast and `240/4`; and in IPv6
  anything outside `2000::/3`, plus IPv4 written as IPv6, NAT64 (`64:ff9b::/96`, `64:ff9b:1::/48`), 6to4, Teredo, the
  documentation ranges, unique-local, link-local and site-local addresses, and an address with a zone index.
- Redirects are followed one at a time, and each hop is held to all of the above. A redirect to `http://169.254.169.254/` after a
  public first hop is `blocked` and never sent.
- One deadline covers the whole check, redirects included (`timeoutMs`, default 5000). A `HEAD` that is refused (405 or 501) is
  sent again as a `GET`. Response headers are capped at 16 KB, no response body is read, and the remote body is never returned.

`isAllowedAddress` replaces the address rule, and `resolve` the resolver. They exist for tests and for a known internal host; a
host that sets `isAllowedAddress` should still call `isPublicAddress` for everything else.

## Errors

Every error is JSON with a fixed code, and never says more than the code needs (no paths, no stack):

```json
{ "error": { "code": "too-large", "message": "The body is over the limit of 20000000 bytes." } }
```

| Status | `code` | When |
| --- | --- | --- |
| 400 | `bad-request` | Empty upload, a `Content-Length` that is not a number, link-check JSON without a `url` |
| 401 | `unauthorized` | `authorize` answered false |
| 403 | `origin-not-allowed` | The `Origin` is another site and is not allowed (below) |
| 404 | `not-found` | No such route, the route is off, or no such file |
| 405 | `method-not-allowed` | Another method; `Allow` lists the right one |
| 413 | `too-large` | Over the size limit |
| 415 | `unsupported` | A type that is not accepted, bytes that are not the declared type, SVG that cannot be cleaned, link-check not sent as JSON |
| 429 | `rate-limited` | `rateLimit` answered false |
| 500 | `storage-failed` | The storage threw; `onError` is told the error |
| 500 | `server-error` | Anything else; `onError` is told the error |

The `code`s for an upload match the reasons the editor's `onImageRejected` uses where they mean the same thing (`too-large`,
`unsupported`); anything else is an `upload-failed` to the editor.

## What the host supplies

The server decides nothing about who may call it. The host does, through hooks:

- **`authorize(req, action)`** runs before every action (`"upload"`, `"read"`, `"link-check"`); false answers 401. Check the host's
  own session cookie or token here. Without it everyone may upload, which is only right for a server nobody else can reach.
  Images are read by `<img>` elements in the page, which send cookies but no custom header such as `Authorization`: gate
  `"read"` by a cookie, or not at all (the keys cannot be guessed).
- **`rateLimit(req, action)`** runs after `authorize`; false answers 429. `createRateLimiter({ limit, windowMs, key })` is a fixed
  window kept in memory for one process; behind a reverse proxy, give it a `key` from the header the proxy sets or from the
  signed-in user, since the connection's address is the proxy's. Several processes need a hook backed by shared storage.
- **`cors`**: `{ origins, credentials, headers }`. `origins` is a list or a function. A listed origin gets
  `Access-Control-Allow-Origin` with `Vary: Origin` and an answer to its preflight (with `credentials`, also
  `Access-Control-Allow-Credentials`; `headers` adds request headers such as `Authorization`). **Without `cors`, any request whose
  `Origin` is not the server's own `Host` is refused** with 403; with `cors`, so is an origin it does not allow. A request with no
  `Origin` (not from a page) is not affected. A server behind a reverse proxy that rewrites `Host` lists its own origin in `cors`.
- **`storage`**: an object with `put(key, { bytes, type })` and `get(key)`. `fileStorage(folder)` keeps files in one folder (made on
  the first upload); `memoryStorage()` is for tests. A storage backed by an object store implements the same two methods and must
  refuse a key `isUploadKey` refuses.
- **`sanitizeSvg`**: pass `sanitizeSvg` from `@rathkit/rte-core/svg` to accept SVG.
- **`onError(error)`**: for the host's log.

TLS, request logs, quotas per user, deleting files and scanning them for malware are the host's.

## Cleaning HTML before it is stored

The editor cleans what it reads, but a value that reaches the server came from a browser, and a browser can send anything. Clean it
again before storing it:

```js
import { cleanHtml } from "@rathkit/rte-server/clean";

const stored = cleanHtml(req.body.html, { content: { profile: "standard" } });
```

`cleanHtml` reads the value with the same reader and content policy the editor uses ([CONTENT-POLICY.md](CONTENT-POLICY.md)) and
writes it out as the editor writes it, so a value from the editor comes back the same and anything else comes back as what the
editor would have kept. Give it the same `content` options as the editor. SVG images are cleaned with the SVG cleaner (`svg: false`
drops them). Markup over the profile's `maxInputLength`, or that cannot be read, gives `<p></p>`, and `onWarning` is told.

## A sample server

This is the whole of a server that takes uploads, checks links and stores documents. `packages/rte-server/src/sample.test.ts` runs
this block as it is written here and calls every route, so it cannot go stale.

```js
import { createServer } from "node:http";
import { sanitizeSvg } from "@rathkit/rte-core/svg";
import { createRateLimiter, createRequestHandler, fileStorage } from "@rathkit/rte-server";
import { cleanHtml } from "@rathkit/rte-server/clean";

const token = process.env.RTE_TOKEN;
const signedIn = (req) => token !== undefined && req.headers.authorization === `Bearer ${token}`;

const rte = createRequestHandler({
  basePath: "/rte",
  storage: fileStorage("uploads"),
  sanitizeSvg,
  linkCheck: true,
  // Images are read by <img> elements, which send no Authorization header.
  authorize: (req, action) => action === "read" || signedIn(req),
  rateLimit: createRateLimiter({ limit: 60 }),
  onError: (error) => console.error(error),
});

const server = createServer(async (req, res) => {
  // The host's own route: the editor's value, cleaned, then stored.
  if (req.method === "POST" && req.url === "/documents") {
    if (!signedIn(req)) return void res.writeHead(401).end();
    let html = "";
    for await (const chunk of req) {
      html += chunk;
      if (html.length > 5_000_000) return void res.writeHead(413, { connection: "close" }).end();
    }
    const clean = cleanHtml(html);
    // Store `clean` here.
    return void res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(clean);
  }
  await rte(req, res);
});

server.listen(Number(process.env.PORT ?? 8080), "127.0.0.1", () => {
  console.log(`listening on http://127.0.0.1:${server.address().port}`);
});
```

On the page, the editor's `upload` sends the file to it:

```js
const editor = createEditor({
  upload: async (file, { signal }) => {
    const res = await fetch("/rte/uploads", { method: "POST", body: file, signal, headers: { "content-type": file.type, authorization: `Bearer ${token}` } });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error.code);
    return { url: body.url };
  },
});
```

## How it is checked

`pnpm test` runs, for this package:

- unit tests for the byte sniffing, the upload keys, both storages (keys that try to leave the folder), the address ranges in every
  spelling, the rate limiter and `cleanHtml`;
- the handler on a real `node:http` server on a free port: uploads, SVG cleaning, a body over the limit sent whole and in chunks,
  wrong and mismatched types, every spelling of `..` on the read route, wrong methods, CORS and its preflight, `authorize`, the rate
  limit and a storage that fails;
- the link checker against a real server on `127.0.0.1`: loopback refused in every spelling without a connection being made,
  private and metadata addresses as numbers and as names, a name with one private address among public ones, redirects to private
  addresses after an allowed first hop, other schemes, credentials and ports, the pinned connection, the deadline and oversized
  headers;
- the sample above.

No test leaves the machine: names are resolved by a stand-in resolver. Not checked: https links against a real certificate, the
behavior of a real resolver beyond `localhost`, and the server under load.
