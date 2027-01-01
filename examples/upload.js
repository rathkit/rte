// A live example (see README.md in this folder): storing pictures on your own server, and what a person sees when that fails.

export const id = "upload";
export const title = "Store pictures on your own server";

/** What the reader can change, in the order to show it. The first value of each is the default. `demo` marks one that does not change the code. */
export const options = [
  { name: "limit", label: "Largest picture", values: [{ value: 20, label: "20 MB" }, { value: 1, label: "1 MB" }] },
  { name: "server", label: "Demo server", demo: true, values: [{ value: "stores", label: "Stores it" }, { value: "fails", label: "Fails once" }] },
];

/** The document the editor starts with, the empty line for the first picture. Without JavaScript, this is the still picture. */
export const html = "<p></p><p>Drop a picture here, paste one, or use the Image button.</p>";

/** One sentence to show under the editor. */
export const note = "In this demo the picture stays in your browser.";

/** The markup the snippet needs on its page. */
export const markup = `<div id="root"></div>
<div id="editor" aria-label="Notes"></div>
<p id="message" role="alert" hidden>That picture is too large.</p>`;

/** The style sheets the snippet imports, and the mounted editor needs. */
export const styles = ["@rathkit/rte-ui/base.css", "@rathkit/rte-themes/auto.css"];

/** Files shown beside the snippet, the same for every choice. */
export const files = [{
  name: "server.js",
  lang: "js",
  code: `import { createServer } from "node:http";
import { createRequestHandler, fileStorage } from "@rathkit/rte-server";

const handler = createRequestHandler({
  basePath: "/rte",
  storage: fileStorage("uploads"),
  maxUploadBytes: 20_000_000,
  // Add \`authorize\` before this is public: without it, anyone can upload.
});

createServer(handler).listen(process.env.PORT ?? 3000, "127.0.0.1");
`,
}];

/** The code for the chosen values. An option left at its default is not written. */
export function snippet({ limit = 20 } = {}) {
  return [
    'import { createEditor } from "@rathkit/rte-core/standard";',
    'import { createStandardUi } from "@rathkit/rte-ui/standard";',
    ...styles.map((name) => `import "${name}";`),
    "",
    "const upload = async (file, { signal }) => {",
    '  const response = await fetch("/rte/uploads", { method: "POST", body: file, signal });',
    '  if (!response.ok) throw new Error("the server refused it");',
    "  return response.json(); // { url }",
    "};",
    "const editor = createEditor({",
    '  element: document.querySelector("#editor"),',
    "  html: savedHtml, upload,",
    ...(limit === 20 ? [] : [`  maxImageFileBytes: ${limit}_000_000,`]),
    '  onImageRejected: ({ reason }) => { document.querySelector("#message").hidden = reason !== "too-large"; },',
    "});",
    'const root = document.querySelector("#root");',
    'const toolbar = { layout: "bold italic | image" };',
    'createStandardUi(editor, { root, toolbar, style: { theme: "auto" } });',
    "",
  ].join("\n");
}

const SAMPLE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABQAgMAAADjM5anAAAADFBMVEW+3PD1vkYublpalm7W18GDAAAAqElEQVR42u3TQQrCMBCF4TbUTfdewlP0CF049/EoWcq7RC8mxKiUojbJv6gIJW/9kceQmaap2Xc66A52ZtDMBuLaCEfWbKz7GKFtCh8OTfM/2D7huI9hfvCFeHvwPuINX7sZp1dKV9hrziVbcdISD11O9npPqt3pMwn45XRFxalyp7UUJ85MLsEnE9BTKAw9hcLQU6gw51aAU1iCYXwVwlBhhRVWuCG8Axs6pM+EJo4IAAAAAElFTkSuQmCC";

/**
 * Builds the editor the snippet describes inside `element`, and returns what takes it away. The editor is loaded here, not with this file.
 * `html` starts it with another document (what the reader has typed so far), and `scheme` is the page's own light or dark choice.
 * The upload function is a stand-in: it answers with the picture itself, as a data address, and makes no request.
 */
export async function mount(element, { limit = 20, server = "stores" } = {}, { html: start = html, scheme } = {}) {
  const [{ createEditor }, { createStandardUi }] = await Promise.all([import("@rathkit/rte-core/standard"), import("@rathkit/rte-ui/standard")]);
  const root = document.createElement("div");
  const surface = document.createElement("div");
  surface.setAttribute("aria-label", "Notes");
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.hidden = true;
  message.textContent = "That picture is too large.";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Try a sample picture (2 MB)";
  element.replaceChildren(root, surface, message, button);

  // A small picture with empty bytes after it, so it is as large as a photo.
  const bytes = Uint8Array.from(atob(SAMPLE.slice(SAMPLE.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const sample = new File([bytes, new Uint8Array(2_000_000 - bytes.length)], "sample.png", { type: "image/png" });
  const addressOf = (file) => file === sample ? SAMPLE : new Promise((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(file);
  });
  const refused = new Set();
  const upload = async (file) => {
    await new Promise((done) => setTimeout(done, 900));
    if (server === "fails" && !refused.has(file)) {
      refused.add(file);
      throw new Error("the server refused it");
    }
    return { url: await addressOf(file) };
  };

  const editor = createEditor({
    element: surface, html: start, upload,
    maxImageFileBytes: limit * 1_000_000,
    onImageRejected: ({ reason }) => { message.hidden = reason !== "too-large"; },
  });
  const ui = createStandardUi(editor, { root, style: { theme: "auto", scheme }, toolbar: { layout: "bold italic | image" } });
  button.addEventListener("click", () => {
    message.hidden = true;
    refused.delete(sample);
    editor.commands.run("image.upload", { file: sample, alt: "Green hills under a yellow sun" });
  });
  return {
    getHtml: () => editor.getHtml(),
    setScheme: (next) => ui.setStyle({ theme: "auto", scheme: next }),
    destroy() {
      ui.destroy();
      editor.destroy();
      element.replaceChildren();
    },
  };
}
