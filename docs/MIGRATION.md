# Moving an integration to the editor

For a team that has a working rich text field today and wants to replace it. The steps are in the order to do them, each one can be
shipped on its own, and the page you end with is a real one: the code blocks marked `sample app` below are run in three browsers by
`tools/browser-checks/migration.mjs` and `packages/rte-server/src/migration-guide.test.ts`, so what you copy is what was checked.

The editor and what it keeps of old content are described by [CONTENT-POLICY.md](CONTENT-POLICY.md); the tool that checks your stored content
is [MIGRATE.md](MIGRATE.md). This page names no other product: what is particular to one product belongs in a compatibility package
(`packages/compat-*`), which this guide does not need.

## 1. Write down what you have

Answer these before you start, because each answer picks a row of a table below.

1. **How the field reaches your page.** A `textarea` in a form, a component in a framework, or markup your own script builds.
2. **What it stores.** HTML in a database column or a file, or something else. The editor reads and writes HTML.
3. **What the toolbar offers, and what people use.** Count the buttons people really press; the rest can wait.
4. **What reads the stored HTML.** Pages, emails, exports, a search index. They keep working if what you store is still HTML, which it is.
5. **Where uploads and link checks go**, if the field has them.

## 2. Check your stored content

Run the report on a copy of the content. It writes nothing:

```sh
npm install --save-dev @rathkit/rte-server@next @rathkit/rte-core@next
npx rte-migrate ./content --compare
```

For each file it says what each profile would drop, and whether any text would be lost ([MIGRATE.md](MIGRATE.md)). Choose the profile that keeps what
your content needs: `strict` for content from people you do not trust, `standard` for most, `loose` for content you trust. Read the `lossy` files by
hand; they are the ones where words or images go. Content that matters stays as it is until you write: the editor loads old HTML without changing the
stored copy, and only the next save writes the editor's form. The command can also write cleaned copies in advance (`--out`).

## 3. Replace the field

Pick the row for your page.

| You have | Use | Start at |
| --- | --- | --- |
| A `textarea` in a form | `upgrade` from `@rathkit/rte-core/upgrade`: the textarea stays in the form and keeps its name, value, validation and reset | the sample app below, and [UPGRADE.md](UPGRADE.md) |
| React, Vue, Svelte, Angular or jQuery | the package for it | [`rte-react`](../packages/rte-react/README.md), [`rte-vue`](../packages/rte-vue/README.md), [`rte-svelte`](../packages/rte-svelte/README.md), [`rte-angular`](../packages/rte-angular/README.md), [`rte-jquery`](../packages/rte-jquery/README.md) |
| Plain markup, or a form that is not a `textarea` | `<rte-editor>` from `@rathkit/rte-element` | [ELEMENT.md](ELEMENT.md) |
| Your own toolbar and a headless model | `@rathkit/rte-headless` | [HEADLESS.md](HEADLESS.md) |

### The sample app

A page that has a form with a `textarea` holding old markup (a `center` element, a `b`, a `font`), and the one script that moves it to the editor:

```html
<!-- sample app: page -->
<form id="post" method="post" action="/posts">
  <label for="body">Body</label>
  <textarea id="body" name="body" required placeholder="Write something">&lt;center&gt;Hello &lt;b&gt;team&lt;/b&gt;&lt;/center&gt;&lt;p&gt;Second&lt;font color="red"&gt; line&lt;/font&gt;&lt;/p&gt;</textarea>
  <button type="submit">Save</button>
</form>
```

```js
// sample app: script
import { upgrade } from "@rathkit/rte-core/upgrade";

const handle = upgrade(document.querySelector("#body"), {
  content: { profile: "standard" }, // what to keep of old markup: strict, standard or loose
});
handle.editor.on("change", (html) => console.log("changed", html.length));
```

What the sample checks, in Chromium, Firefox and WebKit:

- The old markup loads: text and bold stay, the `center` and `font` elements are gone, and the red text stays red.
- Typing changes the form's value, and submitting the form sends the editor's HTML under the field's name, with no old markup in it.
- The field is `required`: an empty document stops the submit and puts you back in the editor.
- Resetting the form restores the starting content, and the stored copy is not touched until a save.

For a framework, the same idea is one component with `defaultValue` (or `value`) for the starting HTML and the `change` event or `onChange` for the new value; see the package's README.

## 4. Map your options

A name for the same idea in each place. [EVENTS.md](EVENTS.md) has the full table for every package.

| What you set | In the editor |
| --- | --- |
| The starting content | `html` (core), the `value` attribute (element), `defaultValue` (React, Vue, Angular), `html` (Svelte, jQuery); for a `textarea`, its own text |
| Read only | `readOnly`, and `disabled` to also leave it out of the tab order |
| A hint while empty | `placeholder` |
| A length limit | `maxLength` (in characters of text, not of HTML) and `onMaxLength` |
| Required | the `required` attribute on the textarea or `<rte-editor>` |
| Spell checking and autofocus | `spellcheck`, `autofocus` |
| Width and height | your own CSS on the element |
| A label | the `label` attribute or the textarea's own `<label>` |
| What HTML is let in | `content: { profile, linkSchemes, styles, ... }` ([CONTENT-POLICY.md](CONTENT-POLICY.md)) |
| Language | a message pack ([LOCALIZATION.md](LOCALIZATION.md)) |
| Events | `ready`, `change`, `focus`, `blur`, `selection` on `editor.on(name, listener)`; `change` carries the HTML |
| Reading and setting the value | `editor.getHtml()`, `editor.setHtml(html)` (setting is not a change) |

## 5. Map your features

| You had | In the editor |
| --- | --- |
| Bold, italic, underline, strike, code, sub and superscript, highlight | the commands `format.*` ([COMMANDS.md](COMMANDS.md)) |
| Headings, quote, code block, rule, alignment, indent, direction | `block.*` commands |
| Text and background color | `format.color`, `format.background` |
| Font family and size | the fonts plugin, with a list you choose ([FONTS.md](FONTS.md)) |
| Lists, checklists | the lists plugin ([LISTS.md](LISTS.md)) |
| Tables | the tables plugin ([TABLES.md](TABLES.md)) |
| Links | built in, with the address check and scheme policy ([LINKS.md](LINKS.md)) |
| Images and uploads | the images plugin; give `upload` a function that sends the file to your server ([IMAGES.md](IMAGES.md), [IMAGE-UPLOADS.md](IMAGE-UPLOADS.md)) |
| Embedded videos and frames | the embeds plugin ([EMBEDS.md](EMBEDS.md)) |
| Footnotes, find and replace, typing shortcuts | the footnotes, find and autoformat plugins, which the standard editor has on by default |
| A button of your own | a plugin that adds a command and an item ([PLUGINS.md](PLUGINS.md)) |
| Pasting from a word processor | built in ([PASTE.md](PASTE.md), [CLIPBOARD.md](CLIPBOARD.md)) |
| Mentions, comments, other data in the HTML | a decoration or your own plugin; they are not kept as unknown attributes, since the editor writes only what its model has |

If something you rely on is in no row, it is not in the editor: [ROADMAP.md](ROADMAP.md) says what is planned and [KNOWN-ISSUES.md](KNOWN-ISSUES.md) what is not done.

## 6. The server

The browser can send anything, so clean what you store with the same reader and policy. This is the only server code the move needs:

```js
// sample app: save
import { cleanHtml } from "@rathkit/rte-server/clean";

/** The HTML to store for the body a form sent. */
export const forStorage = (body) => cleanHtml(body, { content: { profile: "standard" } });
```

Use the same profile as the page. Uploads and link checks have a reference server in [SERVER.md](SERVER.md).

## 7. Before you ship

- [ ] The report of your real content has no `lossy` file you have not read.
- [ ] The profile on the page and on the server is the same one.
- [ ] A form still submits under the same field name, and the page that reads the value still works.
- [ ] Reset, required and a disabled field behave as before.
- [ ] Keyboard use and a screen reader work ([ACCESSIBILITY.md](ACCESSIBILITY.md)); the editor is a native element, so no extra work for focus.
- [ ] You pinned the version: the editor is a beta and the plugin API is not frozen ([SUPPORT.md](SUPPORT.md)).

Go back is cheap: `handle.destroy({ revert: true })` puts the starting textarea back, and the stored HTML is still HTML.
