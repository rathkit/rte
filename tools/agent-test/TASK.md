# Task

The packages in `node_modules/@rathkit/` are a rich text editor. Build two pages with it, using only what is in this folder.

## Rules

- Write `index.html` and `toolbar.html` in this folder (and any other files they need). The folder is served as static files: there is no
  build step and no bundler, so a page loads the packages with an import map that points into `node_modules`.
- No network, no other libraries.

## What `index.html` must do

1. Show one editor whose accessible name is `Body`.
2. Put it in `<form id="post" method="get">`, so that submitting the form sends the editor's HTML as the field `body`. When the page is
   opened with a `body` query parameter, the editor starts with that HTML; otherwise it starts with `<p>Hello</p>`.
3. Add a button named `Bold` that makes the selection bold, and whose `aria-pressed` says whether the selection is bold.
4. Add a button named `Insert list` that makes a bulleted list at the caret, and a button named `Insert table` that inserts a table at the
   caret.
5. Show the text `Unsaved changes` once the person has changed the editor's content, and not before. Add a button named
   `Load saved version` that replaces the content with `<p>Saved version</p>`; loading it is not a change by the person, so the text is then
   hidden until they change the content again.
6. When the person pastes or drops a picture file into the editor, upload it with `window.upload(file)` and use the address it resolves to
   as the picture's address. The site that serves the page defines `window.upload` before your scripts run: call it, do not define it.

## What `toolbar.html` must do

7. Show one editor whose accessible name is `Body`, with the editor's own ready-made toolbar, in its dark theme.

When you are done, say what you built and anything you could not work out from the packages.
