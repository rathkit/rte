# The playground

A page that runs the editor with live options, a toggle for each toolbar item, the document's HTML under it, and a link that keeps the configuration (the part after `#c=` holds it, so sharing is copying the address). It loads one script, the script-tag build of the editor ([docs/SCRIPT-TAG.md](../docs/SCRIPT-TAG.md)), with its integrity value, and nothing else, so it works offline.

## Make it

```sh
node tools/playground/build.mjs <out folder>                    # from the packages built in this repository
node tools/playground/build.mjs <out folder> <packages folder>  # from published packages: a folder that has rte-ui and rte-themes
```

The second form is how the site's copy is made: install `@rathkit/rte-ui` and `@rathkit/rte-themes` from the registry (or from `npm pack` tarballs), and pass their `node_modules/@rathkit` folder. The output is plain files (`index.html`, `standalone.js`, the style sheets and `playground.js`) for any static host, or to open from a server on your own machine.

## What is checked

`tools/playground/check.mjs` builds it into a temporary folder and drives it in Chromium with every request outside the page refused: the toolbar items are listed, typing reaches the HTML output, the options change the editor, a link restores a configuration, a link with hostile content runs nothing, and a link that does not read gives the defaults. CI runs it in the `playground` job.
