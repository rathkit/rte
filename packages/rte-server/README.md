# @rathkit/rte-server

> **Beta.** Not for production yet: the APIs may still change between releases.

A reference server for the editor, on `node:http`: image uploads, link checks, and cleaning HTML before it is stored. Build on it; it is not a hosted service. It also has `npx rte-migrate ./content`, which reports what the editor would change in HTML you already store.

## Install

```sh
npm install @rathkit/rte-server@next @rathkit/rte-core@next
```

## Example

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

## Using with a coding agent

- This is for Node. It is not the editor.
- `createRequestHandler(options)` gives a handler for `node:http`. Set `authorize`: without it every request is allowed.
- `cleanHtml` from `@rathkit/rte-server/clean` cleans an HTML value before it is stored.
- `rte-migrate` writes the cleaned HTML only when asked.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Upload endpoint](https://rathkit.com/docs/rte/recipes/upload-endpoint/) · [API reference](https://rathkit.com/docs/rte/api/rte-server/) · [Server guide](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SERVER.md) · [Moving stored HTML](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/MIGRATE.md)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
