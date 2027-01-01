# Suggestions

Show a list at the caret when someone types a character such as `@`: for mentions, tags or short commands. You find the items and say what a choice puts in the text. This plugin is experimental, so its API may change.

```js page:guide-suggestions
import { createEditor } from "@rathkit/rte-core/standard";
import { suggest } from "@rathkit/rte-core/suggest";

const mentions = suggest({
  trigger: "@",
  label: "People",
  search: async (query, signal) => {
    const answer = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal });
    return answer.json(); // [{ label: "Ada Park", handle: "ada" }]
  },
  insert: (person) => ({ text: `@${person.handle}`, href: `/people/${encodeURIComponent(person.handle)}` }),
});

const element = document.querySelector("#editor");
const editor = createEditor({ element, plugins: [mentions] });
```

An item needs a `label`. It can have a `detail`, shown beside the label, an `href`, and anything else you want back in `insert`.

## Options

| | |
| --- | --- |
| `trigger` | the character that opens the list. Use one plugin for each |
| `label` | the list's name for screen readers |
| `search(query, signal)` | returns the items, or a promise of them. `signal` is aborted when a newer query takes over |
| `insert(item)` | `{ text, href? }`. Without it: the trigger and the label, linked to `item.href` |
| `limit` | the most items shown, 8 by default |
| `longest` | the most characters in a query, 30 by default |
| `announce(count)` | what screen readers hear when the list changes. English by default |

## Keys

| Key | What it does |
| --- | --- |
| Up, Down | move through the list |
| Enter, Tab | put the choice in |
| Escape | close the list, and keep it closed for this word |

The list opens only at the start of a word, and never in code. One undo takes a choice back out.

## Style it

```css
[data-rte-suggest] { border-radius: 0; }
[data-rte-suggest] [aria-selected="true"] { background: rebeccapurple; color: white; }
```

The list is placed in `document.body`, or in the `<dialog>` around the editor.

## What to know

Screen readers differ in how well they follow a list like this, and it has not been tried by hand with one yet.
