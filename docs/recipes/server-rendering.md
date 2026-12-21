# Recipe: server rendering

Two different things are called server rendering, and the editor does one of them by design.

1. **Showing a stored document** on a page the server builds (an article, a comment, a preview): this needs no editor. The stored HTML
   is cleaned once, when it is stored, and sent as it is. This page has the code.
2. **The editor inside a page that is rendered on a server** (Next.js, Nuxt, SvelteKit, Angular): the server sends an empty, named
   surface and the editor is made in the browser when the page loads. Every wrapper does this with no `ClientOnly` component and no
   dynamic import of yours. That has a page of its own, with an example for each framework: [SERVER-RENDERING.md](SERVER-RENDERING.md),
   and an app of each is built and run by `tools/ssr-apps`.

## Showing a document

The editor's HTML is the HTML to show. Clean it where it is stored (a browser cannot be trusted to have done it), and again where it is
shown if it came from somewhere else:

```js run:server-rendering
import { cleanHtml } from "@rathkit/rte-server/clean";
import { exportHtml, importHtml } from "@rathkit/rte-core";

// What a person sent, as a browser or anything else might send it.
const sent = '<p onclick="steal()">Hello <b>world</b></p><script>steal()</script><a href="javascript:steal()">x</a>';

// When it is stored.
const stored = cleanHtml(sent);

// When it is shown on a page, on the server, with no DOM.
const page = `<article class="note">${stored}</article>`;

// The same document read as the editor reads it: loading it again changes nothing.
const again = exportHtml(importHtml(stored));
```

- **`cleanHtml` is the server's copy of the editor's own reading.** It applies the same lists as [CONTENT-POLICY.md](CONTENT-POLICY.md)
  (no script, no event handlers, no unsafe addresses) without a DOM, so it runs in Node, a worker or an edge function.
- **Idempotent.** Cleaning what is already clean changes nothing, so it is safe to clean at both ends.
- **Styles.** A document carries its formatting as inline styles, so a page with a strict policy needs `style-src-attr 'unsafe-inline'`
  to show it as written ([content security policy](content-security-policy.md)).
- **Nothing to hydrate.** A document shown this way is plain HTML. Load the editor only on the page where it is edited.

## What runs on a server

`@rathkit/rte-core` (the model, `importHtml`, `exportHtml`, the engine and its plugins) and `@rathkit/rte-core/markdown` run in Node with
no DOM; the element packages import in Node and do nothing until a page defines them. The list is in
[SERVER-RENDERING.md](SERVER-RENDERING.md#what-runs-on-a-server).
