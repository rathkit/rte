# Rathkit RTE: server form starter

The editor in a form that a server renders, the shape of a Rails, Django or Laravel page: the server writes the HTML, the editor's script and style are two files it links to, and the form is posted the way any form is. The server here is a plain Node file (`server.mjs`, no dependencies of its own) so the starter runs anywhere; the notes below say what to change for the three frameworks.

It shows the same things in every starter: the editor with its starting content and the document's HTML under it, and the Save button posts the form. What the server saved is shown at the bottom.

## Run it

```sh
pnpm install
pnpm build      # the editor's script and style, into dist/assets
pnpm start      # the server, on http://127.0.0.1:4173
```

## How it works

- `src/editor.js` imports the editor and its interface and is built by Vite to `dist/assets/editor.js` and `dist/assets/editor.css`: fixed names, so a template can link to them. Parts the editor loads on first use (dialogs, the find bar) are built next to them.
- The page puts the saved HTML inside `<rte-editor name="body">`. The element is form-associated, so the form posts the HTML under `body` without any script.
- The server cleans the posted HTML with `cleanHtml` from `@rathkit/rte-server/clean` before it stores it. Do the same in your application: the browser's copy can be anything. `rte-server` is Node code; in Rails, Django or Laravel use that framework's own HTML sanitizer, with the elements and attributes your documents use.

## Using it in a framework

1. Build the script and style with Vite (or any bundler) and copy `dist/assets` into the framework's static files.
2. In the template, link the two files and write the editor inside the form: `<rte-ui theme="light"><rte-editor name="body" label="Body">...stored HTML...</rte-editor></rte-ui>`. The stored HTML goes in as markup, so it has to be HTML you cleaned when you stored it.
3. Read the field named `body` in the controller, view or action, clean it, and store it.

Each framework protects forms with a token: put it in the form as the framework says (`csrf_token` in Django and Laravel, `form_authenticity_token` in Rails). The editor does not touch other fields.

## What is in it

- The editor packages come from `@rathkit/rte-element, rte-ui` (and `rte-core`, `rte-headless`, `rte-icons`, `rte-themes`, `rte-server`), at the `next` tag while the editor is a beta. The lockfile holds the versions this starter was last checked with; CI installs it from the lockfile and checks it against the repository's own build on every change, so it works with the editor at that commit.
- Your own tools: `vite`. Their versions are exact, and the `pnpm-workspace.yaml` keeps the rules the editor's repository uses: nothing newer than three days is installed, and no install script runs unless it is listed.
- A starter is a plain project: delete `pnpm-workspace.yaml` if you put it inside a workspace of your own.

The editor's documentation: <https://rathkit.com>. The packages' own README files say what each option does.
