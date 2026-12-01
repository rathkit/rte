# Task

The packages in `node_modules/@rathkit/` are a rich text editor. Build one page with it, using only what is in this folder.

## Rules

- Write `index.html` in this folder (and any other files it needs). The folder is served as static files: there is no build step and no
  bundler, so the page loads the packages with an import map that points into `node_modules`.
- No network, no other libraries.

## What the page must do

1. Show one editor whose accessible name is `Body`.
2. Put it in `<form id="post" method="get">`, so that submitting the form sends the editor's HTML as the field `body`. When the page is
   opened with a `body` query parameter, the editor starts with that HTML; otherwise it starts with `<p>Hello</p>`.
3. Add a button named `Bold` that makes the selection bold, and whose `aria-pressed` says whether the selection is bold.
4. Add a button named `Insert list` that makes a bulleted list at the caret, and a button named `Insert table` that inserts a table at the
   caret.

When you are done, say what you built and anything you could not work out from the packages.
