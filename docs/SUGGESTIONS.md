# Suggestions

`@rathkit/rte-core/suggest` shows a list at the caret when a trigger is typed at the start of a word: mentions, tags, short
commands. It is opt-in and experimental. It knows nothing about what is suggested: you find the items, and say what a choice puts
in the text.

## A mention plugin

```ts
import { createEditor } from "@rathkit/rte-core/standard";
import { suggest, type Suggestion } from "@rathkit/rte-core/suggest";

interface Person extends Suggestion {
  readonly handle: string;
}

const mentions = suggest<Person>({
  trigger: "@",
  label: "People",
  search: async (query, signal) => {
    const answer = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal });
    return (await answer.json()) as Person[];
  },
  insert: (person) => ({ text: `@${person.handle}`, href: `/people/${encodeURIComponent(person.handle)}` }),
});

createEditor({ element, plugins: [mentions] });
```

## Options

| | |
| --- | --- |
| `trigger` | what starts a query. Use one plugin for each |
| `label` | the name of the list for assistive technology |
| `search(query, signal)` | returns the items, or a promise of them. `signal` is aborted when a newer query replaces this one |
| `insert(item)` | `{ text, href? }`. Default: the trigger and the label, linked to `item.href`. An address the editor does not allow leaves plain words |
| `limit` | the most items shown. Default 8 |
| `longest` | the most characters of a query. Default 30 |
| `announce(count)` | the words said when the list changes. Default English, "3 suggestions": give your own for another language |

An item is `{ label, detail?, href? }` and anything else you add; `detail` is shown beside the label.

## How it behaves

- The list opens when the trigger starts a word and closes when a space is typed, the caret leaves the word or the editor loses
  the focus. It does not open in code.
- Up and Down move, Enter or Tab put the choice in, a click does too. Escape closes it, and it stays closed for that word.
- With no items there is no list, and the keys do what they always do.
- While the answer to a new query is on its way there is nothing to pick, so a slow search can not put in an old choice.
- What is put in is ordinary text or an ordinary link, with a space after it, and one undo takes it back.

The writing area names the highlighted option with `aria-activedescendant`, and the number of items is announced. Screen readers
differ in how well they follow this in an editable region; it has not been tried by hand.

## Styling

The list has a plain default look that any rule of yours replaces:

```css
[data-rte-suggest] { border-radius: 0; }
[data-rte-suggest] [aria-selected="true"] { background: rebeccapurple; color: white; }
```

It is placed in `document.body`, or in the `dialog` around the editor.
