---
title: "Events"
description: "What the editor reports, and the events the element sends, with the payload of each."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`ready` is the constructor returning, and the element's `rte-ready`; the rest are in the table. The same five are reported by every package, spelled the way its framework spells them (see [Events and options](EVENTS)).

| Event | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `ready` | stable | The editor is built and usable. The payload is the editor. | `ready` |
| `change` | stable |  | `change: (html: string) => void` |
| `focus` | stable |  | `focus: (editor: Editor) => void` |
| `blur` | stable |  | `blur: (editor: Editor) => void` |
| `selection` | stable |  | `selection: (selection: Selection) => void` |

## Events of `<rte-editor>`

| Event | Status |
| --- | --- |
| `rte-blur` | stable |
| `rte-change` | stable |
| `rte-focus` | stable |
| `rte-open` | experimental |
| `rte-ready` | stable |
| `rte-selection` | stable |
