# Font family and size

**Decision (roadmap 2.1, issue #25):** the editor allows font family and font size as **values from a list the host gives**, never as
arbitrary CSS. This is the opt-in `@rathkit/rte-core/fonts` plugin, and it is not in the standard editor. Without it, no font is kept,
and what a page looks like stays with the host's styles.

**Why a list.** A font on pasted text is the most common thing a word processor or a web page carries that makes a document look like its
source and not like its host. Taking every value would bring back the mixed fonts the editor exists to avoid, and a free-form `font-family`
or `font-size` is the input that breaks a layout. A list gives the writer the choice and the host the control: only values it chose can
ever be written, so the output is as predictable as with no fonts at all.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { fonts } from "@rathkit/rte-core/fonts";

const editor = createEditor({
  element,
  plugins: [fonts({
    families: [
      { label: "Serif", value: 'Georgia, "Times New Roman", serif' },
      { label: "Monospace", value: "Menlo, Consolas, monospace" },
    ],
    sizes: [
      { label: "Small", value: "12px" },
      { label: "Normal", value: "16px" },
      { label: "Large", value: "24px" },
    ],
  })],
});
```

## The lists

- `families`: `label` for the menu and `value`, the CSS `font-family` written. A value is letters, digits, spaces, commas, hyphens,
  underscores and quotes (`FAMILY_VALUE`), so it can never carry other CSS. A family whose first name is already listed is left out.
- `sizes`: `label` and `value`, a number with `px`, `pt`, `em`, `rem` or `%` (`SIZE_VALUE`). A size listed twice is left out.
- A value that is not allowed is left out, and the editor's warning handler is told (`plugin-message`).
- The editor does not load fonts. The host's stylesheet makes the families available.

## In and out

- **HTML out:** `<span style="font-family: …;">` and `<span style="font-size: …;">`, nested outside the other marks in that order
  (`{ type: "fontFamily" | "fontSize", value }` in the model).
- **HTML in** (loading, `setHtml` and pasting alike, in every content profile): `font-family` and `font-size` on a span are read only
  through the list.
  - A **family** is kept when one of the names in the markup is the first name of a listed family (compared without case or quotes), and
    the listed value is what is stored. Any other family is dropped.
  - A **size** is kept when it is listed; any other size is mapped to the nearest listed size in pixels (`pt` is 4/3 px, `em` and `rem`
    are 16 px, `%` is 0.16 px, and the keywords from `xx-small` to `xx-large` are 9, 10, 13, 16, 18, 24 and 32 px). A value that is not
    a size is dropped.
  - Taking the plugin away stops fonts from being read. Fonts already in the document stay until something changes them.
- **Markdown** has no fonts. `exportMarkdown` drops them, and Markdown in carries none.

## Editing

| Command | Argument | Does |
| --- | --- | --- |
| `font.family` | a listed family's value, or `""` | Puts the family on the selected text, or takes it away with `""`. With a caret it is chosen for the text typed next. A value not in the list changes nothing. Value: the family of the first selected character, or of the character before the caret |
| `font.size` | a listed size's value, or `""` | The same, for the size |

- Two toolbar menus, **Font** and **Size**, list the values in the order given, then **Default font** and **Default size**. The labels
  are the host's, as with presets.
- Clear formatting (`format.clear`) takes both away.

## Verified

`src/fonts/fonts.test.ts` covers: what loading keeps, drops and maps; paste through the same list; no font without the plugin; values
that are left out with a warning; the commands on a selection and at a caret; Clear formatting; Markdown; and the menus.
