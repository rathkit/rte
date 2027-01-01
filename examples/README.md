# Live examples

One file per example, for the docs site: a snippet, two or three options the reader can change, and the running editor beside it. The
site reads these files from a release tag and draws the page around them. Nothing here is published to npm.

Each file exports:

| Name | What it is |
| --- | --- |
| `id`, `title` | The file's name without `.js`, and the words above the example |
| `options` | `[{ name, label, values: [{ value, label }] }]`. The first value is the default |
| `html` | The document the editor starts with, and the still picture when there is no JavaScript |
| `markup` | The HTML the snippet needs on its page |
| `styles` | Every style sheet a version of the snippet imports. The page loads them all for the mounted editor |
| `note` | Optional: one sentence to show under the editor, such as what the demo does instead of sending |
| `files` | Optional: `[{ name, lang, code }]`, files shown beside the snippet, the same for every choice. Each needs a check in `tools/check-example-files.mjs` that runs it |
| `snippet(values)` | The code for those values, as text. It reads the saved document from a variable, `savedHtml` |
| `mount(element, values, { html, scheme })` | Builds that editor in `element`. Resolves to `{ getHtml, setScheme, destroy }` |

A guide or a recipe shows one with `<!-- live: rte/ID -->` on a line of its own. GitHub does not show the line.

Rules:

- The file imports nothing at the top. `mount` loads the editor with `import()`, so a page can show the code before it loads the editor.
- Two or three options, each with something to see in the editor. The snippet has at most 21 lines, and the lines that change are close together.
- An option the code does not show (how the demo's server behaves) has `demo: true`.
- A mounted editor sends nothing: where the snippet makes a request, `mount` has a stand-in, and `note` says so.
- No `eval`: the options are real controls, and the snippet is only shown.
- To change an option: `getHtml()`, `destroy()`, then `mount` again with that HTML, so the reader keeps what they typed.

`tools/examples.test.mjs` checks the shape of each file. `tools/browser-checks/examples.mjs` runs the snippet and `mount` for every
combination of the options in three browsers, under a strict content security policy, and fails when the two are not the same editor.
