# @rathkit/rte-server

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

A reference server for the editor, on `node:http`: image uploads, link checks, and the clean-up of an HTML value before it is
stored. It is a reference to build on, not a hosted service. The contract (routes, request and response shapes, limits and error
codes) is in [SERVER.md](https://github.com/rathkit/rte/blob/main/docs/SERVER.md).

## Install

```sh
npm install @rathkit/rte-server@next @rathkit/rte-core@next
```

This package has no dependencies of its own. `@rathkit/rte-core` is an optional peer dependency: the SVG cleaner and the
`/clean` entry point come from it, so install it alongside.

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

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/main/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/main/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
