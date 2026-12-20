// A server that renders a page with a form, as a Rails, Django or Laravel view does, and keeps what is posted. No dependencies but the editor's own.
//   pnpm build, then pnpm start (PORT and HOST are read from the environment)
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { cleanHtml } from "@rathkit/rte-server/clean";

// The build's files: the entry and the parts it loads on first use (dialogs, the find bar), all in dist/assets with plain names.
const types = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const asset = /^\/assets\/([\w-]+)(\.js|\.css)$/;
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// What the form has saved. A real application keeps this in its database.
let saved = "<p>Start here</p>";

/** The page: the form with the editor in it, and what is saved, as text. */
const page = () => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Rathkit RTE: server form starter</title>
    <link rel="stylesheet" href="/assets/editor.css">
    <script type="module" src="/assets/editor.js"></script>
  </head>
  <body>
    <main>
      <h1>Rathkit RTE</h1>
      <form id="post" method="post" action="/">
        <rte-ui theme="light">
          <rte-editor name="body" label="Body">${saved}</rte-editor>
        </rte-ui>
        <p><button>Save</button></p>
      </form>
      <h2>The HTML</h2>
      <output id="html"></output>
      <h2>Saved on the server</h2>
      <pre id="saved">${escape(saved)}</pre>
    </main>
  </body>
</html>
`;

/** The fields of a form posted as application/x-www-form-urlencoded, from at most 1 MB of body. */
const readForm = (request) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  request.on("data", (chunk) => {
    size += chunk.length;
    if (size > 1_000_000) { reject(new Error("too large")); request.destroy(); } else chunks.push(chunk);
  });
  request.on("end", () => resolve(new URLSearchParams(Buffer.concat(chunks).toString("utf8"))));
  request.on("error", reject);
});

const server = createServer(async (request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  try {
    if (request.method === "GET" && path === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page());
    } else if (request.method === "GET" && asset.test(path)) {
      const [, name, extension] = asset.exec(path);
      response.writeHead(200, { "content-type": types[extension] }).end(readFileSync(new URL(`dist/assets/${name}${extension}`, import.meta.url)));
    } else if (request.method === "POST" && path === "/") {
      // Clean what arrives before it is stored: the browser's copy is not to be trusted.
      saved = cleanHtml((await readForm(request)).get("body") ?? "");
      response.writeHead(303, { location: "/" }).end();
    } else {
      response.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    }
  } catch {
    response.writeHead(400, { "content-type": "text/plain" }).end("Bad request");
  }
});

server.listen(Number(process.env.PORT ?? 4173), process.env.HOST ?? "127.0.0.1");
