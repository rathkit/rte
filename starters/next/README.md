# Rathkit RTE: next starter

A Next.js app (App Router). The editor is a client component: the server sends the surface as markup and the browser makes it live.

It shows the same things in every starter: the editor with its starting content and the document's HTML under it; the framework starters add a Bold button that follows the selection. Copy the folder and change it.

## Run it

```sh
pnpm install
pnpm dev        # a dev server
pnpm build      # a production build
pnpm start      # serve the build (or the app, for Angular)
```

## What is in it

- The editor packages come from `@rathkit/rte-react` (and `rte-core`, `rte-headless`), at the `next` tag while the editor is a beta. The lockfile holds the versions this starter was last checked with; CI installs it from the lockfile and checks it against the repository's own build on every change, so it works with the editor at that commit.
- Your own framework and tools: `next`, `react`. Their versions are exact, and the `pnpm-workspace.yaml` keeps the rules the editor's repository uses: nothing newer than three days is installed, and no install script runs unless it is listed.
- A starter is a plain project: delete `pnpm-workspace.yaml` if you put it inside a workspace of your own.

The editor's documentation: <https://rathkit.com>. The packages' own README files say what each option does.
