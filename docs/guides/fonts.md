# Fonts

Let people pick a font and a size from a list you choose. Nothing outside the list is ever kept, so pasted text cannot bring its own fonts along. Without this plugin, the editor keeps no fonts at all.

```js page:guide-fonts
import { createEditor } from "@rathkit/rte-core/standard";
import { fonts } from "@rathkit/rte-core/fonts";

const element = document.querySelector("#editor");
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

editor.setHtml('<p><span style="font-family: georgia; font-size: 22px">Hello</span> <span style="font-family: Papyrus">there</span></p>');
```

The toolbar gets a Font menu and a Size menu, each with a way back to the default. From code, use the commands `font.family` and `font.size`.

## What happens to other fonts

The same rule applies to loaded and pasted HTML:

| In the HTML | What is kept |
| --- | --- |
| a family that starts like one in your list | your value for it |
| any other family | nothing |
| a size in your list | that size |
| any other size | the nearest one in your list |

So the example above keeps Georgia for "Hello" and makes it 24px, and drops the font on "there".

## What to know

- The editor does not load fonts. Your style sheet does.
- A size is a number with `px`, `pt`, `em`, `rem` or `%`. A value that is not allowed is left out of the menu, with a warning.
- Markdown has no fonts, so exporting to Markdown drops them.
- If you take the plugin away later, fonts already in the open document stay until someone changes them.
