# Recipes

Short pages that do one thing the way it is meant to be done, each with code that is run by a test. The code on a page is what the
test ran, so it does not go stale: a change that breaks a recipe fails the build until the recipe or the change is fixed.

| Recipe | You want to |
| --- | --- |
| [A plugin of your own](custom-plugin.md) | add a command, a key, a toolbar item or a repair |
| [A toolbar of your own](custom-toolbar.md) | choose what the toolbar shows, or draw it yourself |
| [Theming](theming.md) | match your brand, switch light and dark, check your colors |
| [An upload endpoint](upload-endpoint.md) | store the images people add, and send them from the editor |
| [A strict content security policy](content-security-policy.md) | run the editor on a page that allows no inline script |
| [Forms and validation](forms-and-validation.md) | put the editor in a form, require it, show your own message |
| [Server rendering](server-rendering.md) | show a stored document, or use the editor in Next.js, Nuxt, SvelteKit or Angular |
| [Accessibility notes](accessibility.md) | what the page around the editor has to do |
| [Saving and loading](saving-and-loading.md) | load a document, save it as it is edited, and cope with a failed save |

## How the code is checked

A fenced block marked `js run:<name>` is run with Node against the built packages, followed by checks of what it should have done
(`pnpm check:recipes`, `tools/check-recipes.mjs`). A block marked `js page:<name>` is run on a real page in Chromium, Firefox and WebKit
as part of the browser checks (`tools/browser-checks/recipes.mjs`), with the page's own markup and a stand-in for the server, and the
checks press the keys and click the buttons a person would. A block with no such mark is a fragment of one that is, or output. A block
that no check covers fails the test.
