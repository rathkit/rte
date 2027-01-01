// A live example (see README.md in this folder): the first editor, with three options the reader can change.

export const id = "quick-start";
export const title = "Your first editor";

/** What the reader can change, in the order to show it. The first value of each is the default. */
export const options = [
  { name: "toolbar", label: "Toolbar", values: [{ value: "full", label: "Everything" }, { value: "short", label: "The basics" }] },
  { name: "status", label: "Word count", values: [{ value: true, label: "Shown" }, { value: false, label: "Hidden" }] },
  { name: "readOnly", label: "Editing", values: [{ value: false, label: "On" }, { value: true, label: "Read-only" }] },
];

/** The document the editor starts with. Without JavaScript, this is the still picture. */
export const html = "<h2>Release notes</h2><p>This build is <strong>ready to try</strong>.</p><ul><li>Faster paste</li><li>New table tools</li></ul>";

/** The markup the snippet needs on its page. */
export const markup = `<div id="root"></div>
<div id="editor" aria-label="Notes"></div>`;

/** The style sheets the snippet imports, and the mounted editor needs. */
export const styles = ["@rathkit/rte-ui/base.css", "@rathkit/rte-themes/auto.css"];

// What does not fit on one row goes behind a More button, so the toolbar stays small on a phone.
const SHORT = "undo redo | bold italic link";

/** The code for the chosen values. An option left at its default is not written. */
export function snippet({ toolbar = "full", status = true, readOnly = false } = {}) {
  return [
    'import { createEditor } from "@rathkit/rte-core/standard";',
    'import { createStandardUi } from "@rathkit/rte-ui/standard";',
    ...styles.map((name) => `import "${name}";`),
    "",
    "const editor = createEditor({",
    '  element: document.querySelector("#editor"),',
    "  html: savedHtml,",
    ...(readOnly ? ["  readOnly: true,"] : []),
    "});",
    "",
    "createStandardUi(editor, {",
    '  root: document.querySelector("#root"),',
    '  style: { theme: "auto" },',
    toolbar === "short" ? `  toolbar: { layout: "${SHORT}", overflow: true },` : "  toolbar: { overflow: true },",
    ...(status ? [] : ["  status: false,"]),
    "});",
    "",
  ].join("\n");
}

/**
 * Builds the editor the snippet describes inside `element`, and returns what takes it away. The editor is loaded here, not with this file.
 * `html` starts it with another document (what the reader has typed so far), and `scheme` is the page's own light or dark choice.
 */
export async function mount(element, { toolbar = "full", status = true, readOnly = false } = {}, { html: start = html, scheme } = {}) {
  const [{ createEditor }, { createStandardUi }] = await Promise.all([import("@rathkit/rte-core/standard"), import("@rathkit/rte-ui/standard")]);
  const root = document.createElement("div");
  const surface = document.createElement("div");
  surface.setAttribute("aria-label", "Notes");
  element.replaceChildren(root, surface);
  const editor = createEditor({ element: surface, html: start, readOnly });
  const ui = createStandardUi(editor, {
    root,
    style: { theme: "auto", scheme },
    status,
    toolbar: toolbar === "short" ? { layout: SHORT, overflow: true } : { overflow: true },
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
