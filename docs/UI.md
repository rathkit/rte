# The styled interface and theming

`@rathkit/rte-ui` draws a toolbar and dialogs from the editor's interface items, on top of `@rathkit/rte-headless`, and styles them with tokens.
There are three ways to use the editor's interface, in order of effort: pick a theme, give a style provider, or skip this package and draw your own
from `@rathkit/rte-headless`.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";   // with the default icons
const editor = createEditor({ element: document.createElement("div"), html });
const ui = createStandardUi(editor, { root: document.querySelector("#editor"), style: { theme: "auto" } });
```

Load `@rathkit/rte-ui/base.css` and the theme files you use (`@rathkit/rte-themes/light.css`, `dark.css`, `auto.css`, `high-contrast.css`, `density.css`).
All shipped CSS is in cascade layers, so your own unlayered CSS wins without a specificity fight. That includes a reset: an unlayered
`* { margin: 0; padding: 0 }` takes the spacing out of the editor and its dialogs. Put the reset in a layer that comes first, and name the
order before any stylesheet: `@layer reset, rathkit;`.

## Parts

Every element carries `data-rte-part`: `root`, `toolbar`, `button`, `select`, `separator`, `icon`, `label`, `content`, `menu-host`, `menu`, `menu-item`, `menu-separator`, `menu-keys`, `floating`, `tooltip`, `dialog`, `dialog-title`,
`field-row`, `field-label`, `field-check`, `field`, `field-error`, `dialog-error`, `actions`, `action`. Selectors and the `classes` option address parts by these names, never by class,
so the inside of the interface can change without breaking a theme. The only class is `rte-root`, which scopes everything to one editor.
Nothing reaches outside it, and tokens are never set on `:root`, so two editors on a page can differ.

## Tokens

Plain CSS custom properties (35 now, at most 50), named for roles, not values.

| Group | Tokens |
| --- | --- |
| Color | `--rte-bg`, `--rte-surface`, `--rte-surface-raised`, `--rte-fg`, `--rte-fg-muted`, `--rte-border`, `--rte-border-subtle`, `--rte-accent`, `--rte-accent-fg`, `--rte-accent-subtle`, `--rte-danger`, `--rte-selection-bg`, `--rte-control-hover`, `--rte-control-active`, `--rte-brand`, `--rte-brand-text` |
| Space | `--rte-space-1` to `--rte-space-4`, `--rte-control-size` (a control is at least 24 px, the WCAG 2.2 target size; 32 px by default) |
| Shape | `--rte-radius-s`, `--rte-radius-m`, `--rte-border-width` |
| Focus | `--rte-focus-color`, `--rte-focus-width`, `--rte-focus-offset` |
| Type | `--rte-font-ui`, `--rte-font-content`, `--rte-font-heading`, `--rte-font-mono`, `--rte-font-size`, `--rte-line-height` |
| Motion, depth | `--rte-motion-duration`, `--rte-shadow-popover` |

## Presets

`light`, `dark`, `auto` (follows the system, and `data-rte-scheme="light"` or `"dark"` overrides it), and `high-contrast`, each a small CSS file of token
values (under 1 KB gzipped). Density (`compact`, `comfortable`) changes space and control size, whatever the theme. The tests compute the contrast of every
pair in every theme: text is at least 4.5:1, the edges of controls and the focus ring at least 3:1. The brand is Rathkit's: Prussian blue and brass, with
Archivo for headings and Instrument Sans for text; fonts are named in the tokens but not loaded, so load them yourself or the system font is used.

## The style provider

Plain data, no code needed except for `parts`:

```ts
interface StyleProvider {
  theme?: string;                        // a preset name: sets data-rte-theme
  scheme?: "light" | "dark";
  density?: "compact" | "comfortable";
  tokens?: Partial<Record<TokenName, string>>;   // set on the root; beats the preset
  icons?: Record<string, string | (() => Node)>; // SVG markup you trust, or a function; the rest fall back to the defaults
  classes?: Partial<Record<PartName, string>>;   // extra classes on every element of a part
  messages?: Partial<Record<MessageKey, Message>>;// every word the interface says, by stable id: words, or plural forms
  locale?: string;                               // the interface's language: `lang`, plural rules, numbers
  dir?: "ltr" | "rtl";                           // the interface's direction; default: the page's
  parts?: { button?: (context) => HTMLElement }; // last resort: your own element for a button (it must still be accessible)
}
ui.setStyle(next);   // switch at run time: nothing is rebuilt
ui.setStyle({ ...next, ...pack });   // a message pack ({ locale, dir, messages }) is part of a style
```

Order of precedence: the defaults in `base.css` (light values, used only if no theme is loaded), then the preset, then `tokens`, then your CSS.
Icons are parsed by the browser inside a `<template>` and must be exactly one `<svg>` with no script or event handlers, or they are ignored and the item shows
its words instead. `messages` can rename any item (`item.bold`), a select's choices, a dialog's fields, the dialog buttons, and what is announced ("{label} on").
Other languages, plural forms, the keys and right-to-left interfaces are in [LOCALIZATION.md](LOCALIZATION.md).

## Accessibility the interface adds on the headless layer

A visible focus ring (on the editor, inside its border, while the writing area has the focus), a pressed state that does not rely on color (a thicker bottom edge and a border), tooltips with the key (`Bold (Ctrl+B)`; see below), forced-colors rendering with real borders and outlines, no animation when the person prefers reduced motion, and spoken confirmation
when a toggle is pressed. Controls keep their name from `aria-label`, so an icon-only toolbar is still named. The headless layer supplies roving focus,
`aria-pressed`, `aria-disabled`, and the dialog and menu behavior. The keyboard, contrast, motion and zoom audit, with a result for each surface, is [ACCESSIBILITY.md](ACCESSIBILITY.md).

## Dialogs

The code that builds the dialogs (`dialogs.js`, and the Image dialog's Upload tab, `image-dialog.js`) is loaded the first time a dialog is opened, with `import()`: the dialog appears a moment after the button or menu entry is pressed (one module fetch, then it opens as before, with the focus inside and back on the opener when it closes). Pressing again while it loads changes nothing, and an interface destroyed in the meantime opens nothing.

Every dialog an interface item asks for (`kind: "dialog"`: the link, anchor and image dialogs, the list and table ones, and any a
plugin adds) is drawn the same way and behaves the same way, because all of them are built on one headless contract,
`createFormDialog` (see [HEADLESS.md](HEADLESS.md#dialogs)):

- It opens as a modal `<dialog>` named by its title, with the page behind out of reach, and the focus on its first field. Every
  field has a visible label. Tab and Shift+Tab stay inside.
- Escape closes it and changes nothing; the focus goes back to the control that opened it (the menu's button for a menu entry), or
  to the editor if that control is gone. Keys that belong to an input method's composition are left to it, Escape and Enter included
  (checked with synthetic composition events; not yet with a real input method).
- Enter submits from any field, a checkbox or a list included, except a several-line field, where Ctrl+Enter (Cmd+Enter) does.
- On submit each field is checked (required, an address against the editor's link schemes), then the item's own `validate`, and
  then its command runs. The dialog closes only when the command succeeds. A problem is shown next to its field (`field-error`),
  tied to it by `aria-describedby`, marked `aria-invalid`, announced, and the field takes the focus; a refusal of the whole form
  (the command changed nothing although the values were changed) is shown in `dialog-error`. Submitting values that were not
  changed just closes the dialog.
- A dialog whose command is unavailable, as in a read-only editor, does not open.
- It is at most 26rem wide and fits a 320 by 256 window (400% zoom): what does not fit scrolls inside the dialog, never sideways.

A dialog item can describe more than plain fields: `choicesFrom` names a command whose state value is the choices of a list (the
places a link can lead to), and the field is hidden when there are none; `fills` makes choosing write into another field; a
`textarea` field takes several lines; `validate(values, snapshot)` checks the values together and returns
`{ message, key, field }`; and `messages` lists the words that check can say by message id, so a translation can be checked for them.
The browser checks run one suite against every dialog item they find (`tools/browser-checks/dialogs.mjs`); a dialog without a
fixture there fails it.

## Menus and tooltips

A `menu` item in the interface list is drawn as a button that opens a list of commands (the Table menu is one). It is the headless menu: arrow keys move through the entries, typing jumps to one, Enter or Space chooses, Escape closes and returns the focus to the button, and a click elsewhere closes it. An entry whose command is unavailable stays reachable and says `aria-disabled`; a toggle entry is a `menuitemcheckbox` with `aria-checked`, and a check mark in front of it so the state never depends on color. After a choice the focus goes back to the editor, and toggles are announced.

Tooltips are one shared element (`data-rte-part="tooltip"`, `role="tooltip"`) put under the control it is for. The tip shows after a pause when the pointer rests on a control and at once when the keyboard focuses it; it is dismissed with Escape (anywhere on the page) without moving the pointer or the focus; the pointer can move onto it without it going away; and it goes when the pointer or focus leaves. The words are the control's accessible name already, so the tip is not announced a second time. Controls carry the tip text in `data-rte-tip`.

## Configuring the toolbar

One object says what is in the toolbar and how it behaves:

```ts
createUi(editor, {
  root,
  toolbar: {
    layout: "undo redo | block | bold italic link | *",
    visible: (item, snapshot) => item.id !== "unlink" || !item.disabled,
    overflow: true,
    sticky: true,
  },
});
```

| | |
| --- | --- |
| `layout` | which items, in what order and grouping, by item id: groups separated by `\|` in a string, or a list of lists (`[["bold", "italic"], ["link"]]`). `*` stands for every item not named, in their own groups. Without `*`, items not named are left out. An id with no item is passed over, so leaving a plugin out does not change the layout. Default: everything |
| `visible` | asked with each item's state and the editor's snapshot as the editor changes; `false` hides the control. Keyboard movement and separators follow what is shown |
| `overflow` | one row, with a More button that shows the rest in place. Default: off, the controls wrap |
| `sticky` | the toolbar stays at the top of the window while the page scrolls past the editor; set `--rte-toolbar-top` for a page with its own fixed header. No ancestor between the editor and the page may clip with `overflow` |

Item ids are those in `editor.ui.items("toolbar.main")`; the styled interface adds `source` and `shortcuts`. A plugin or your own
code adds a custom item with `editor.ui.add("toolbar.main", item)` ([PLUGINS.md](PLUGINS.md)), and the layout places it by its id.

`layout` and `visible` belong to `createToolbar` in `@rathkit/rte-headless`, so a toolbar you draw yourself takes them too. The
framework wrappers give you the editor: pass it to `createUi` or `createToolbar` with the same object. On the elements:

```html
<rte-toolbar for="body" layout="bold italic | link"></rte-toolbar>
<rte-ui layout="undo redo | bold italic link" sticky overflow><rte-editor id="body" label="Body"></rte-editor></rte-ui>
```

`visible` is code: set `config` on `<rte-toolbar>` or `toolbarConfig` on `<rte-ui>`. What they give wins over the attributes.

## Selection toolbar and context menu

The code for them (`floating.js`) is fetched only when one of the two is asked for, and then as soon as the interface is made (they listen for the selection and the right button from the start), not with the interface itself; so they appear a moment after creation, and an interface without them never fetches it. Calling `setStyle` before it arrives is fine: it is drawn in the style current when it arrives.

Both are off unless asked for: `createUi(editor, { root, selectionToolbar: true, contextMenu: true })`. They are made from interface items like the main toolbar, so they have the same names, icons, keys, dialogs and disabled and pressed states, and the same keyboard behavior from the headless layer.

The **selection toolbar** (`data-rte-part="floating"`, `role="toolbar"`) shows over selected text, or under it when there is no room above, and follows the page when it scrolls. It reads the `toolbar.floating` slot; when that slot is empty it is given bold, italic, underline, strike, code, link, unlink and clear formatting, copied from the main toolbar. It waits until the pointer is released, so it does not flicker while a selection is dragged; it stays away after a touch, where the browser draws its own handles and menu; and it hides when the caret is collapsed or the focus leaves the editor. Alt+F10 moves the focus into it (the arrow keys then move between controls), and Escape puts the focus back in the editor and hides it until the selection changes. A control's tip is dismissed by the first Escape, so closing the bar can take two.

The **context menu** opens on the right button, at the pointer (or at the selection, from the keyboard: Shift+F10 or the menu key), kept inside the window. The automated checks press the key in Chromium only; the other engines are covered by the hand-testing script. It reads the `menu.context` slot; when that slot is empty it is given undo, redo and the common formatting controls. It is a menu in the usual sense: arrow keys, type-ahead, Enter or Space to choose, Escape to close with the focus back in the editor. It replaces the browser's menu, which has spelling suggestions and the system's own entries, so two ways to the browser's menu are kept: Shift with the right button, and a touch long-press. Leave `contextMenu` off if those suggestions matter more than the shortcuts.

Either list is yours to change: add items to `toolbar.floating` or `menu.context` with `editor.ui.add` before creating the interface, and the defaults are not added. Words: `floating.label` and `context.label` name the two for assistive technology.

## As an element: `<rte-ui>`

`@rathkit/rte-ui/element` gives the same interface to the editor element, by attributes, for pages and frameworks that use `<rte-editor>` (from `@rathkit/rte-element`):

```html
<rte-ui theme="light" selection-toolbar context-menu>
  <rte-editor label="Notes"></rte-editor>
</rte-ui>
```

Register it with `import "@rathkit/rte-ui/element/define"` (or call `defineUi()` from `@rathkit/rte-ui/element`; the name is `rte-ui` unless you pass another). Load `base.css` and a theme's CSS as usual. The interface is drawn inside the `<rte-editor>`, so its value, form behavior, properties and events are unchanged.

Attributes: `layout`, `sticky` and `overflow` (see [Configuring the toolbar](#configuring-the-toolbar)); `theme`, `scheme` and `density` (changing them restyles at once); `selection-toolbar`, `context-menu` and `status="false"` (changing them builds the interface again; the document is kept). The `styleProvider` property takes everything attributes cannot say (icons, messages, tokens, classes), and `ui` is the interface once it is built. In a framework, use the element in a template like any custom element; it is checked in React, Vue, Angular and Svelte (see [ELEMENT.md](ELEMENT.md#in-a-framework), including the one Vue detail). The framework wrappers (`rte-react` and the others) stay without a styled interface; to give one of them the styled interface, call `createUi` with the editor it makes.

## Find bar and status line

When the editor has the find plugin, a bar sits between the toolbar and the writing area (`data-rte-part="findbar"`). It opens with the toolbar button or Mod-f, with the focus in the search box. The bar's code is loaded the first time a search is opened (a separate file, `findbar.js`, fetched with `import()`), so an editor that is never searched does not fetch it and the bar is not in the page until then; it appears a moment after the key, with the focus in it, and nothing needs to be done to wait for it. Enter and Shift+Enter move between matches, Escape closes it and puts the focus back in the editor. It holds no search logic: it reads `find.set` and runs the `find.*` commands. The find plugin paints the matches with the page's highlight registry (`::highlight(rte-find)`, `rte-find-current`) where the browser has one, with or without this bar, so nothing in the document changes; the match being looked at is the selection, and is painted 3:1 darker than the others so it is not told apart by hue alone. The count is announced once typing pauses. Two more toggles sit beside Match case and Whole word: Ignore accents, and In selection (the range selected when it is switched on; with only a caret it stays off and says so). Stepping past the last match, or back past the first, wraps round the document and says "Wrapped around the document" at once.

When the editor has `upload` (or the deprecated `uploadImage`), the toolbar gets an Upload image button (it opens the browser's file chooser, several files at once) and the Image dialog gets an Upload tab (below) and a list sits between the toolbar and the writing area (`data-rte-part="uploads"`, empty and hidden until a file is sent). Each row (`upload`) has the file's name (`upload-name`), a `<progress>` bar (`upload-bar`), a note (`upload-note`: "Sending…", then the percentage, or why it failed) and buttons: Cancel while it is sent; Try again and Remove after a failure. It holds no upload logic: it reads the state of `image.upload` and runs `image.upload.cancel` and `image.upload.retry` (see `docs/IMAGES.md`). A failure and a finished upload are announced to screen readers; every button's accessible name includes the file name. Pasted and dropped files appear in the list too. Because these are editing commands, they are off in a read-only editor: an upload still going when the editor becomes read-only finishes without putting the image in.

**The Image dialog's Upload tab.** With an upload function the Image dialog has two tabs, Upload (the one it opens on) and By address (`role="tablist"`, `tab` and `tabpanel`; the arrow keys, Home and End move between them, and the arrow directions follow the writing direction). The Upload panel is a drop zone (`data-rte-part="drop-zone"`, with `data-rte-over` while a file is dragged over the dialog) around a real file input, so it is reached with Tab and works without a drop. Dropping a file anywhere in the dialog takes the first image (and switches to the Upload tab); the note under it (`drop-note`, a polite live region) says "cat.png, 24 KB chosen", or why a file was refused. The description and the Decorative box below the tabs apply to both ways, and with `requireAlt` both are checked before anything is sent. OK on the Upload tab runs `image.upload` with `{ file, alt, decorative, at }` (the caret from when the dialog opened) and closes the dialog; progress, failure and retry go on in the list above. With no file the dialog says so and keeps the focus on the file control. With `requireAlt` the toolbar's Upload button opens this dialog on its Upload side (no tabs) instead of the file chooser, because a file cannot be sent before it has a description. On a touch screen (`pointer: coarse`) the zone says "Choose a photo" instead of "Drop an image here", and its controls are 44 pixels tall. The parts are `tabs`, `tab`, `drop-zone` and `drop-note`; the words are the `imageDialog.*` keys. The input is native, the styles use no inline style and no script, and nothing is previewed (no `blob:` address).

A custom interface does not need any of this: build your own control, and run `image.upload` with `{ file, alt?, decorative?, at? }`, `image.upload.cancel` and `image.upload.retry`, and read the list from `commands.state("image.upload").value`.

A status line (`data-rte-part="status"`) under the writing area shows the words and characters, or the selected words against the whole. It is recounted at most a few times a second. Turn it off with `status: false`.

## HTML source

The view's code (`source.js`) loads the first time the button is pressed: the text box opens a moment later, with the focus in it, and a second press while it loads does nothing. The same goes for the keyboard shortcuts list (`shortcuts.js`, on its button) and the list of uploads (`uploads.js`, made when the first image is sent; it is not in the page before, and the picture's own upload is not held up by it).

When the editor can give its HTML, a toolbar button (`source`) swaps the writing area for a text box with the document's HTML, one block to a line. Closing it with the button applies what was typed through `document.setHtml`, so it is read like anything pasted (what is not allowed is dropped) and is one undo step. Escape closes it and throws the changes away. While it is open the other buttons do nothing.

## Full screen and print

`fullscreen: true` adds a button that fills the window with the editor, and the stylesheet prints the writing alone. See
[EXPORT.md](EXPORT.md).

## Special characters and keyboard shortcuts

A Special characters menu inserts common symbols (currency, dashes, arrows, comparison signs) through `text.insert`. A Keyboard shortcuts button opens a dialog listing every command that has a key, read from the editor's own key map, so it follows whatever the host has rebound. When a list or a table takes Tab, it also says how to leave the writing area: Escape, then Tab (`shortcuts.leave`, `shortcuts.leaveKeys`).
