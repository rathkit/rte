# Starters

Small projects to copy: the editor in each of the stacks a team is likely to be using. Each is a project of its own with its own lockfile, and shows the editor, a Bold button, and the document's HTML under it.

| Starter | Stack |
| --- | --- |
| [`vanilla`](vanilla) | No framework: the custom elements, with Vite |
| [`react`](react) | React, with Vite |
| [`vue`](vue) | Vue, with Vite |
| [`svelte`](svelte) | Svelte, with Vite |
| [`angular`](angular) | Angular |
| [`jquery`](jquery) | jQuery, with Vite |
| [`next`](next) | Next.js (App Router) |
| [`nuxt`](nuxt) | Nuxt |
| [`sveltekit`](sveltekit) | SvelteKit |
| [`astro`](astro) | Astro |
| [`server-form`](server-form) | A form a server renders (the shape of a Rails, Django or Laravel page), with a plain Node server |

Copy a folder out of the repository, then `pnpm install` and `pnpm dev`. The editor is at the `next` tag while it is a beta.

## How they are checked

`tools/starters/run.sh <name>` installs a starter from its lockfile, puts the repository's built packages over the installed `@rathkit` ones, builds it, serves the build, and drives it in Chromium with the network off for everything after the install: the editor appears, typing reaches the page's own output, nothing is requested from outside, and the page logs no error. CI runs it for every starter on every change (the `starters` job).

When a release is published, refresh each lockfile (`pnpm update "@rathkit/*"` in the starter), so a copy starts from the newest beta.
