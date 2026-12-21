---
title: "@rathkit/rte-server"
description: "A reference server for the editor: image uploads, link checks and the clean-up of HTML before it is stored, on node:http."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-server` 0.7.0-beta.2

A reference server for the editor: image uploads, link checks and the clean-up of HTML before it is stored, on node:http.

## Entry points

| Import | Names |
| --- | --- |
| `@rathkit/rte-server` | 22 |
| `@rathkit/rte-server/migrate` | 9 |
| `@rathkit/rte-server/clean` | 2 |

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { createServer } from "node:http";
import { sanitizeSvg } from "@rathkit/rte-core/svg";
import { createRequestHandler, fileStorage, createRateLimiter } from "@rathkit/rte-server";
import { cleanHtml } from "@rathkit/rte-server/clean";

const handler = createRequestHandler({
  storage: fileStorage("uploads"),
  sanitizeSvg,
  linkCheck: true,
  authorize: (req) => req.headers.authorization === `Bearer ${process.env.TOKEN}`,
  rateLimit: createRateLimiter({ limit: 60 }),
});
createServer(handler).listen(8080);

const stored = cleanHtml('<p onclick="x()">Hi<script>x()</script></p>'); // "<p>Hi</p>"
```

## `@rathkit/rte-server`

### `LinkCheckOptions`

Interface. Import it from `@rathkit/rte-server`.

Options for `checkLink`.

```ts
export interface LinkCheckOptions {
    /** The whole check, redirects included, in milliseconds. Default 5000. */
    readonly timeoutMs?: number;
    /** Redirects followed before giving up. Default 5. */
    readonly maxRedirects?: number;
    /** Ports a link may use. Default 80, 443, 8080 and 8443. */
    readonly ports?: readonly number[];
    /** Longest address checked, in characters. Default 2048. */
    readonly maxUrlLength?: number;
    /** The User-Agent sent. Default `rte-server-link-check`. */
    readonly userAgent?: string;
    /** Resolves a host name to its addresses. Default: the system resolver (`dns.lookup` with `all`). */
    readonly resolve?: (hostname: string) => Promise<readonly ResolvedAddress[]>;
    /**
     * Whether an address may be connected to. Default `isPublicAddress`. Replace it only to allow more in a test or for a known
     * internal host, never to allow everything.
     */
    readonly isAllowedAddress?: (address: string) => boolean;
}
```

### `LinkCheckReason`

Type. Import it from `@rathkit/rte-server`.

Why a check ended as it did.

```ts
export type LinkCheckReason = "ok" | "http-error" | "invalid-url" | "blocked" | "timeout" | "too-many-redirects" | "unreachable";
```

### `LinkCheckResult`

Interface. Import it from `@rathkit/rte-server`.

The result of `checkLink`.

```ts
export interface LinkCheckResult {
    /** The address that was asked about. */
    readonly url: string;
    /** True when the last answer was a 2xx status. */
    readonly ok: boolean;
    /** The last HTTP status, or null when there was no answer. */
    readonly status: number | null;
    /** The address of the last answer (after redirects), or null when there was none. */
    readonly finalUrl: string | null;
    /** Redirects followed. */
    readonly redirects: number;
    readonly reason: LinkCheckReason;
}
```

### `RASTER_TYPES`

Constant. Import it from `@rathkit/rte-server`.

The raster image types an upload may be, with the file extension each is stored under.

```ts
export declare const RASTER_TYPES: Readonly<Record<string, string>>;
```

### `RateLimiterOptions`

Interface. Import it from `@rathkit/rte-server`.

Options for `createRateLimiter`.

```ts
export interface RateLimiterOptions {
    /** Requests allowed per key in each window. */
    readonly limit: number;
    /** The window, in milliseconds. Default 60,000. */
    readonly windowMs?: number;
    /**
     * The key a request is counted under. Default the connection's remote address with the action. Behind a reverse proxy that
     * address is the proxy's: give a key from the header the proxy sets, or from the signed-in user.
     */
    readonly key?: (req: RequestLike, action: ServerAction) => string;
    /** The clock, in milliseconds. Default `Date.now`. */
    readonly now?: () => number;
}
```

### `RequestLike`

Interface. Import it from `@rathkit/rte-server`.

The request a handler reads: an `http.IncomingMessage` fits.

```ts
export interface RequestLike extends AsyncIterable<Uint8Array | string> {
    readonly method?: string | undefined;
    readonly url?: string | undefined;
    readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
    /** The connection; its `remoteAddress` is the default key of `createRateLimiter`. */
    readonly socket?: {
        readonly remoteAddress?: string | undefined;
    } | undefined;
    /** Stops reading the request (an `http.IncomingMessage` has it). */
    destroy?(error?: Error): unknown;
}
```

### `ResolvedAddress`

Interface. Import it from `@rathkit/rte-server`.

A resolved address. `family` is 4 or 6.

```ts
export interface ResolvedAddress {
    readonly address: string;
    readonly family: number;
}
```

### `ResponseLike`

Interface. Import it from `@rathkit/rte-server`.

The response a handler writes: an `http.ServerResponse` fits.

```ts
export interface ResponseLike {
    statusCode: number;
    readonly headersSent?: boolean;
    setHeader(name: string, value: string | number | readonly string[]): unknown;
    end(chunk?: Uint8Array | string): unknown;
}
```

### `ServerAction`

Type. Import it from `@rathkit/rte-server`.

What a request asks to do, as the hooks are told.

```ts
export type ServerAction = "upload" | "read" | "link-check";
```

### `ServerError`

Class. Import it from `@rathkit/rte-server`.

An error with a code and the HTTP status it is sent with.

```ts
export declare class ServerError extends Error {
    /** The HTTP status. */
    readonly status: number;
    /** The code in the JSON body. */
    readonly code: ServerErrorCode;
    constructor(status: number, code: ServerErrorCode, message: string);
}
```

### `ServerErrorCode`

Type. Import it from `@rathkit/rte-server`.

The error codes in a JSON error body (`{ "error": { "code", "message" } }`). docs/SERVER.md lists when each is sent.

```ts
export type ServerErrorCode = "bad-request" | "unauthorized" | "origin-not-allowed" | "not-found" | "method-not-allowed" | "too-large" | "unsupported" | "rate-limited" | "storage-failed" | "server-error";
```

### `ServerOptions`

Interface. Import it from `@rathkit/rte-server`.

Options for `createRequestHandler`.

```ts
export interface ServerOptions {
    /** Where uploads are kept. Without it the upload and read routes answer 404. */
    readonly storage?: UploadStorage;
    /** Prefix of every route, such as `/api/rte`. Default none. */
    readonly basePath?: string;
    /** Largest raster upload in bytes. Default 20,000,000, the editor's own `maxImageFileBytes`. */
    readonly maxUploadBytes?: number;
    /** Raster types accepted. Default all of `RASTER_TYPES`. */
    readonly imageTypes?: readonly string[];
    /**
     * The SVG cleaner (`sanitizeSvg` from `@rathkit/rte-core/svg`). SVG uploads are refused without it; with it, the cleaned copy
     * is what is stored, and SVG that cannot be cleaned is refused. SVG over 256 KB is refused before it is read.
     */
    readonly sanitizeSvg?: (source: string) => string | undefined;
    /** The address an upload is served from, given its key. Default `<basePath>/uploads/<key>`, served by this handler. */
    readonly publicUrl?: (key: string) => string;
    /** Serve stored uploads at `GET <basePath>/uploads/<key>`. Default true; turn it off when another server serves them. */
    readonly serveUploads?: boolean;
    /** Turns the link-check route on, with these options. Default off: the route answers 404. */
    readonly linkCheck?: LinkCheckOptions | boolean;
    /**
     * Called before every action; false answers 401 `unauthorized`. The host checks its own session or token here. Without it every
     * request is allowed, which is only right on a server that is not reachable by anyone else.
     */
    readonly authorize?: (req: RequestLike, action: ServerAction) => boolean | Promise<boolean>;
    /** Called after `authorize`; false answers 429 `rate-limited`. See `createRateLimiter` for a simple one. */
    readonly rateLimit?: (req: RequestLike, action: ServerAction) => boolean | Promise<boolean>;
    /**
     * Origins allowed to call from another site. Without it, a request whose `Origin` is not the server's own `Host` is refused
     * with 403 `origin-not-allowed`, and no CORS headers are sent.
     */
    readonly cors?: {
        readonly origins: readonly string[] | ((origin: string) => boolean);
        /** Allow cookies and credentials. Default false. */
        readonly credentials?: boolean;
        /** Request headers a page may send besides `Content-Type`, such as `Authorization`. */
        readonly headers?: readonly string[];
    };
    /** Told about errors that answer 500, for the host's log. The answer itself never says more than `server-error`. */
    readonly onError?: (error: unknown) => void;
}
```

### `StoredFile`

Interface. Import it from `@rathkit/rte-server`.

A stored file.

```ts
export interface StoredFile {
    readonly bytes: Uint8Array;
    /** The media type it was stored as. */
    readonly type: string;
}
```

### `UploadStorage`

Interface. Import it from `@rathkit/rte-server`.

Where uploads go. Keys are always in the form `isUploadKey` accepts; a storage refuses any other.

```ts
export interface UploadStorage {
    /** Stores the bytes under the key. Must not replace a file that is already there. */
    put(key: string, file: StoredFile): Promise<void>;
    /** The file under the key, or undefined when there is none. */
    get(key: string): Promise<StoredFile | undefined>;
}
```

### `checkLink`

Function. Import it from `@rathkit/rte-server`.

Checks whether a link answers. It never throws: everything that goes wrong is a `reason` in the result. Only public addresses
are connected to (see `isPublicAddress`), redirects are followed by hand and checked hop by hop, a HEAD that is refused is tried
again as a GET, and no response body is read.

```ts
export declare function checkLink(raw: string, options?: LinkCheckOptions): Promise<LinkCheckResult>;
```

### `createRateLimiter`

Function. Import it from `@rathkit/rte-server`.

A `rateLimit` hook that allows `limit` requests per key in each window, counted in memory.

```ts
export declare function createRateLimiter(options: RateLimiterOptions): (req: RequestLike, action: ServerAction) => boolean;
```

### `createRequestHandler`

Function. Import it from `@rathkit/rte-server`.

A handler for `http.createServer`: uploads, served uploads and link checks, as docs/SERVER.md describes.

```ts
export declare function createRequestHandler(options?: ServerOptions): (req: RequestLike, res: ResponseLike) => Promise<void>;
```

### `fileStorage`

Function. Import it from `@rathkit/rte-server`.

Keeps uploads as files in one folder, made when the first file is stored. Files are written once (an existing file is never
replaced) and the media type is read back from the extension.

```ts
export declare function fileStorage(folder: string): UploadStorage;
```

### `isPublicAddress`

Function. Import it from `@rathkit/rte-server`.

True when the address is a public unicast address the link checker may connect to. A host name is not an address: resolve it
first. IPv6 may be written with or without brackets.

```ts
export declare function isPublicAddress(address: string): boolean;
```

### `isUploadKey`

Function. Import it from `@rathkit/rte-server`.

True for a key the server could have made: 32 lowercase hex digits, a dot and a known extension. Nothing else names a file.

```ts
export declare function isUploadKey(key: string): boolean;
```

### `memoryStorage`

Function. Import it from `@rathkit/rte-server`.

Keeps uploads in memory, for tests and trials. Everything is lost when the process ends.

```ts
export declare function memoryStorage(): UploadStorage;
```

### `sniffImageType`

Function. Import it from `@rathkit/rte-server`.

The raster image type the bytes are, from their first bytes, or undefined when they are none of `RASTER_TYPES`.

```ts
export declare function sniffImageType(bytes: Uint8Array): string | undefined;
```

## `@rathkit/rte-server/migrate`

### `HtmlReport`

Interface. Import it from `@rathkit/rte-server/migrate`.

What reading a piece of HTML with a content profile takes out. Every table maps a name to how many of it are gone.

```ts
export interface HtmlReport {
    readonly profile: ContentProfile;
    /** The HTML as the editor writes it. Not what to store when `error` is set. */
    readonly output: string;
    /** The markup could not be read as a whole (over the profile's length limit, or the reader failed): `output` is an empty document and nothing should be written. */
    readonly error: string | undefined;
    /** The output is not the input, byte for byte. Most stored HTML is changed by being written the editor's way. */
    readonly changed: boolean;
    /** Elements that are not in the output. Their text stays, unless `lostWords` says otherwise. */
    readonly elements: Readonly<Record<string, number>>;
    readonly attributes: Readonly<Record<string, number>>;
    readonly styles: Readonly<Record<string, number>>;
    readonly links: Readonly<Record<string, number>>;
    readonly images: Readonly<Record<string, number>>;
    /** Words that were in the input and are not in the output: text that would be lost. At most the first 20. */
    readonly lostWords: readonly string[];
    /** How many words are lost in all. */
    readonly lostWordCount: number;
    /** Nothing is gone: no element, attribute, style, link, image or word. */
    readonly lossless: boolean;
}
```

### `InspectOptions`

Interface. Import it from `@rathkit/rte-server/migrate`.

Options for `inspectHtml`.

```ts
export interface InspectOptions {
    /** The content profile and single choices, as given to the editor. Default the `standard` profile. */
    readonly content?: ContentOptions;
    /** Keep SVG images, cleaned. Default true. */
    readonly svg?: boolean;
}
```

### `Inventory`

Interface. Import it from `@rathkit/rte-server/migrate`.

What a piece of markup holds, counted by name.

```ts
export interface Inventory {
    /** Elements by tag name: `p`, `font`, `script`. Equivalent tags are counted under one name (`b` and `strong` are both `strong`). */
    readonly elements: Readonly<Record<string, number>>;
    /** Attributes by `tag[name]`: `a[href]`, `p[align]`. */
    readonly attributes: Readonly<Record<string, number>>;
    /** Style properties by name: `color`, `position`. */
    readonly styles: Readonly<Record<string, number>>;
    /** Link addresses by what they point to: a scheme (`https`, `javascript`), `relative` or `fragment`. */
    readonly links: Readonly<Record<string, number>>;
    /** Image addresses by what they point to: a scheme (`https`, `data`), or `relative`. */
    readonly images: Readonly<Record<string, number>>;
    /** The words of the text, in order, with whitespace collapsed. Script and style text is not text. */
    readonly words: readonly string[];
}
```

### `MigrateIo`

Interface. Import it from `@rathkit/rte-server/migrate`.

Where the tool's output goes, so it can be tested.

```ts
export interface MigrateIo {
    readonly out: (text: string) => void;
    readonly err: (text: string) => void;
    readonly cwd: string;
}
```

### `addressKind`

Function. Import it from `@rathkit/rte-server/migrate`.

What an address points to: its scheme, `fragment` for `#...`, `relative` for the rest. Spaces and control characters do not hide a scheme.

```ts
export declare function addressKind(address: string): string;
```

### `compareProfiles`

Function. Import it from `@rathkit/rte-server/migrate`.

The report for each profile, to choose one: what the strictest takes out is a superset of what the loosest does.

```ts
export declare function compareProfiles(html: string, options?: Omit<InspectOptions, "content">): Readonly<Record<ContentProfile, HtmlReport>>;
```

### `inspectHtml`

Function. Import it from `@rathkit/rte-server/migrate`.

Reads the HTML as the editor would load it and reports what that takes out. Nothing is written.

```ts
export declare function inspectHtml(html: string, options?: InspectOptions): HtmlReport;
```

### `inventory`

Function. Import it from `@rathkit/rte-server/migrate`.

Counts what is in the markup, as the editor's reader sees it.

```ts
export declare function inventory(html: string): Inventory;
```

### `runMigrate`

Function. Import it from `@rathkit/rte-server/migrate`.

Runs the tool. Returns the exit code: 0 done, 1 something to say (see --check, or an error), 2 used wrongly.

```ts
export declare function runMigrate(argv: readonly string[], io: MigrateIo): number;
```

## `@rathkit/rte-server/clean`

### `CleanHtmlOptions`

Interface. Import it from `@rathkit/rte-server/clean`.

Options for `cleanHtml`.

```ts
export interface CleanHtmlOptions {
    /** The content profile and choices, as given to the editor (`content` on `createEditor`). Default the `standard` profile. */
    readonly content?: ContentOptions;
    /** Keep SVG images, cleaned by the SVG cleaner. Default true, as with the `standard` editor; false drops them. */
    readonly svg?: boolean;
    /** Told about an option that cannot be used, about markup over the length limit, and about markup that could not be read. */
    readonly onWarning?: (message: string) => void;
}
```

### `cleanHtml`

Function. Import it from `@rathkit/rte-server/clean`.

Cleans an HTML value: what the editor would keep if it loaded the value, written out as the editor writes it. Scripts, event
handlers, unsafe addresses, styles outside the profile and anything else the content policy drops are gone. Markup over the
profile's length limit, or that cannot be read, gives an empty document (`<p></p>`), and `onWarning` is told.

```ts
export declare function cleanHtml(html: string, options?: CleanHtmlOptions): string;
```
