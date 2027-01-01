// A live example (see README.md in this folder): a preset theme, an accent color of your own and the spacing.

export const id = "theming";
export const title = "Themes, color and spacing";

/** What the reader can change, in the order to show it. The first value of each is the default. */
export const options = [
  { name: "theme", label: "Theme", values: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }] },
  { name: "accent", label: "Accent", values: [{ value: "preset", label: "Preset" }, { value: "green", label: "Green" }] },
  { name: "density", label: "Spacing", values: [{ value: "normal", label: "Normal" }, { value: "compact", label: "Compact" }] },
];

/** The document the editor starts with. Without JavaScript, this is the still picture. */
export const html = "<h2>Your colors</h2><p>A theme sets every color. One line makes the accent yours: <a href=\"https://rathkit.com/docs/rte/\">links</a> and pressed buttons use it.</p>";

/** The markup the snippet needs on its page. */
export const markup = `<div id="root"></div>
<div id="editor" aria-label="Notes"></div>`;

/** Every style sheet a version of the snippet imports. The mounted editor needs them all. */
export const styles = ["@rathkit/rte-ui/base.css", "@rathkit/rte-themes/light.css", "@rathkit/rte-themes/dark.css", "@rathkit/rte-themes/density.css"];

// One green for each theme, so that it can be read on both.
const GREEN = { light: "#0b6e4f", dark: "#59d1a5" };

/** The code for the chosen values. An option left at its default is not written. */
export function snippet({ theme = "light", accent = "preset", density = "normal" } = {}) {
  return [
    'import { createEditor } from "@rathkit/rte-core/standard";',
    'import { createStandardUi } from "@rathkit/rte-ui/standard";',
    'import "@rathkit/rte-ui/base.css";',
    `import "@rathkit/rte-themes/${theme}.css";`,
    ...(density === "compact" ? ['import "@rathkit/rte-themes/density.css";'] : []),
    "",
    'const element = document.querySelector("#editor");',
    "const editor = createEditor({ element, html: savedHtml });",
    "",
    "createStandardUi(editor, {",
    '  root: document.querySelector("#root"),',
    "  toolbar: { overflow: true },",
    "  style: {",
    `    theme: "${theme}",`,
    ...(accent === "green" ? [`    tokens: { "--rte-accent": "${GREEN[theme]}" },`] : []),
    ...(density === "compact" ? ['    density: "compact",'] : []),
    "  },",
    "});",
    "",
  ].join("\n");
}

/**
 * Builds the editor the snippet describes inside `element`, and returns what takes it away. The editor is loaded here, not with this file.
 * `html` starts it with another document (what the reader has typed so far). The theme is the reader's choice here, so `setScheme` does nothing.
 */
export async function mount(element, { theme = "light", accent = "preset", density = "normal" } = {}, { html: start = html } = {}) {
  const [{ createEditor }, { createStandardUi }] = await Promise.all([import("@rathkit/rte-core/standard"), import("@rathkit/rte-ui/standard")]);
  const root = document.createElement("div");
  const surface = document.createElement("div");
  surface.setAttribute("aria-label", "Notes");
  element.replaceChildren(root, surface);
  const editor = createEditor({ element: surface, html: start });
  const ui = createStandardUi(editor, {
    root,
    toolbar: { overflow: true },
    style: {
      theme,
      ...(accent === "green" ? { tokens: { "--rte-accent": GREEN[theme] } } : {}),
      ...(density === "compact" ? { density } : {}),
    },
  });
  return {
    getHtml: () => editor.getHtml(),
    setScheme() {},
    destroy() {
      ui.destroy();
      editor.destroy();
      element.replaceChildren();
    },
  };
}
