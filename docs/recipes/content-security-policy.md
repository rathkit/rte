# Recipe: a strict content security policy

The editor runs under a policy that allows no inline script, no `eval` and no scripts from anywhere but your own site. It needs one
thing a strict policy usually withholds: **inline style attributes**, because the formatting in a document (a text color, an alignment, a
column width) is written as `style="…"` on the elements, in the HTML you store and in the page that shows it while it is edited.

This is the policy the browser checks run the editor and its styled interface under, in Chromium, Firefox and WebKit, with the toolbar,
a selection toolbar, formatting commands, the find bar (which loads its code when first opened) and a table in use. No violation is
reported.

```http
Content-Security-Policy:
  default-src 'none';
  script-src 'self';
  style-src-elem 'self';
  style-src-attr 'unsafe-inline';
  img-src 'self' data:;
  connect-src 'self';
  font-src 'self';
  base-uri 'none';
  form-action 'self'
```

- **`script-src 'self'` and nothing else.** No `'unsafe-inline'`, no `'unsafe-eval'`, no `'wasm-unsafe-eval'`. The packages are plain
  modules and the parts the interface loads when first used (the find bar, the dialogs, the source view) are files of the same site, so
  they are allowed by `'self'`. A page that has an inline script of its own, such as an import map, gives it a `nonce`; the editor needs none.
- **`style-src-elem 'self'`** is for the style sheets: `base.css`, a theme file and your own. The editor makes no `<style>` element.
- **`style-src-attr 'unsafe-inline'`** is the one allowance. It lets an element carry a `style` attribute, and nothing else: it does not
  allow a `<style>` element or a `style` sheet from anywhere. A browser that does not know `style-src-attr` falls back to `style-src`,
  so for older engines write `style-src 'self' 'unsafe-inline'` as well, which is less strict.
  Without it the editor still works, but a color, an alignment or an image's float is not drawn, and the browser logs a violation for each.
- **`img-src 'self' data:`**: `data:` is for images pasted into the document, which are embedded as data addresses until your `upload`
  function stores them. Add the host your uploads are served from if it is not your site, or leave `data:` out and set `upload`
  so no data image stays in a document.
- **`connect-src`** is for your own `upload` and save functions; the editor makes no request itself.
- **Embeds.** If you enable the embeds plugin, add `frame-src` with the providers you allow and no more, for example
  `frame-src https://www.youtube-nocookie.com https://player.vimeo.com`. The policy is the real guard here: the plugin refuses other
  addresses, and the browser refuses a frame the policy does not list ([EMBEDS.md](EMBEDS.md)).
- **Trusted Types** (`require-trusted-types-for 'script'`) is not part of the checked policy. Say so to anyone who asks.

## Sending it with a page

Put it in an HTTP header, not a `<meta>` element where you can, so it covers the page from its first byte. The check below sets it as a
header on a page that loads the editor and its styled interface from the same origin, and fails on any `securitypolicyviolation`.

```js page:csp
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";

const editor = createEditor({ element: document.querySelector("#editor"), html: '<p style="color: red">Hello</p><table><tr><td>a</td></tr></table>' });
createStandardUi(editor, { root: document.querySelector("#root"), selectionToolbar: true });

// Formatting that is written as style attributes.
editor.focus();
editor.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } });
editor.commands.run("format.bold");
editor.commands.run("block.align", "right");

// What the page itself should do: hear of every violation.
document.addEventListener("securitypolicyviolation", (event) => console.error("CSP:", event.violatedDirective, event.blockedURI));
```

Listen for `securitypolicyviolation` while you adopt a policy, or send reports with `report-to`, and tighten from the reports. The
packages' own check is the one above: a policy that is looser than this one and still reports nothing is a policy you can tighten.
