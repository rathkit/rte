// A live example (see README.md in this folder): which buttons the styled toolbar shows, and in what order.

export const id = "toolbar";
export const title = "Choose what the toolbar shows";

/** What the reader can change, in the order to show it. The first value of each is the default. */
export const options = [
  { name: "buttons", label: "Buttons", values: [{ value: "basics", label: "The basics" }, { value: "writing", label: "For writing" }, { value: "all", label: "Everything" }] },
  { name: "fullscreen", label: "Full screen", values: [{ value: false, label: "No button" }, { value: true, label: "Button" }] },
];

/** The document the editor starts with. Without JavaScript, this is the still picture. */
export const html = "<h2>Meeting notes</h2><p>Name the buttons you want. A bar <strong>|</strong> starts a new group.</p><ul><li>Short toolbars are easier to use</li></ul>";

/** The markup the snippet needs on its page. */
export const markup = `<div id="root"></div>
<div id="editor" aria-label="Notes"></div>`;

/** The style sheets the snippet imports, and the mounted editor needs. */
export const styles = ["@rathkit/rte-ui/base.css", "@rathkit/rte-themes/auto.css"];

const LAYOUTS = {
  basics: "undo redo | bold italic link",
  writing: "block | bold italic | list-bulleted list-numbered | link",
  all: "*",
};
// The full-screen button is an item like the others: a layout that names its items has to name it too. First, so it is not behind More.
const layoutOf = (buttons, fullscreen) => (fullscreen ? `fullscreen | ${LAYOUTS[buttons]}` : LAYOUTS[buttons]);

/** The code for the chosen values. An option left at its default is not written. */
export function snippet({ buttons = "basics", fullscreen = false } = {}) {
  return [
    'import { createEditor } from "@rathkit/rte-core/standard";',
    'import { createStandardUi } from "@rathkit/rte-ui/standard";',
    ...styles.map((name) => `import "${name}";`),
    "",
    'const element = document.querySelector("#editor");',
    "const editor = createEditor({ element, html: savedHtml });",
    "",
    "createStandardUi(editor, {",
    '  root: document.querySelector("#root"),',
    '  style: { theme: "auto" },',
    "  toolbar: {",
    `    layout: "${layoutOf(buttons, fullscreen)}",`,
    "    overflow: true, // what does not fit goes behind More",
    "  },",
    ...(fullscreen ? ["  fullscreen: true,"] : []),
    "});",
    "",
  ].join("\n");
}

/**
 * Builds the editor the snippet describes inside `element`, and returns what takes it away. The editor is loaded here, not with this file.
 * `html` starts it with another document (what the reader has typed so far), and `scheme` is the page's own light or dark choice.
 */
export async function mount(element, { buttons = "basics", fullscreen = false } = {}, { html: start = html, scheme } = {}) {
  const [{ createEditor }, { createStandardUi }] = await Promise.all([import("@rathkit/rte-core/standard"), import("@rathkit/rte-ui/standard")]);
  const root = document.createElement("div");
  const surface = document.createElement("div");
  surface.setAttribute("aria-label", "Notes");
  element.replaceChildren(root, surface);
  const editor = createEditor({ element: surface, html: start });
  const ui = createStandardUi(editor, {
    root,
    style: { theme: "auto", scheme },
    toolbar: { layout: layoutOf(buttons, fullscreen), overflow: true },
    fullscreen,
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
