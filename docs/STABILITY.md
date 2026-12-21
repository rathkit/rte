# Stability

What a page that uses the editor can rely on, name by name: the options, the events, the commands, the events the element sends, the warning codes, and the style
tokens. (The plugin API has its own list, in [PLUGINS.md](PLUGINS.md).) Each name is `stable` or `experimental`. This page is written from
`tools/stability.txt`, and `pnpm check:stability` fails when the built packages, that file or this page differ, so a new, removed or
changed name is a reviewed change.

- **Stable** is the promise made for 1.0: the name stays, and so does what it takes and gives, with the rules in
  [RELEASING.md](RELEASING.md) ("Stability of the options, events, commands and tokens"). Before 1.0 a stable name can still change in a
  minor release, and the change is announced the way that section says. It is never changed in a patch release.
- **Experimental** can change or go in any release, with a line in the changelog. Use it, and expect to read the changelog when you update.
- A name that is on none of the lists below (an export that is not an option, an event, a command or a token) is covered by the export check,
  `pnpm check:api`, which fails when a name goes from a package: see "The compatibility check between releases".

What the lists do not see: an option's shape is its own declaration with the names of other types in it, so a change inside such a type is not
caught here; a command is its name, and what it takes is written in [COMMANDS.md](COMMANDS.md); an event's payload is its declared type. Say a
change to any of these in the changelog.

<!-- stability:start -->

**Option**: What `createEditor` takes (and so `<rte-editor>`, the wrappers and the compat packages): the editor's own options, the standard plugins' switches and the image policy.

| Member | Status |
| --- | --- |
| `element` | stable |
| `html` | stable |
| `pasteHandlers` | experimental |
| `readOnly` | stable |
| `disabled` | stable |
| `loadRemoteImages` | stable |
| `onUnhandledInput` | experimental |
| `plugins` | stable |
| `placeholder` | stable |
| `maxLength` | stable |
| `onWarning` | stable |
| `content` | experimental |
| `onMaxLength` | stable |
| `spellcheck` | stable |
| `autofocus` | stable |
| `messages` | experimental |
| `mode` | stable |
| `lists` | stable |
| `autoformat` | stable |
| `find` | stable |
| `tables` | stable |
| `footnotes` | stable |
| `linking` | stable |
| `upload` | stable |
| `uploadImage` | experimental |
| `maxInlineImageBytes` | stable |
| `maxImageFileBytes` | stable |
| `lazyImages` | stable |
| `fluidImages` | stable |
| `requireAlt` | stable |
| `onImageRejected` | stable |

**Event**: What the editor reports, by name (`editor.on(name, listener)`). Every package reports the same five, spelled the way its framework does.

| Member | Status |
| --- | --- |
| `ready` | stable |
| `change` | stable |
| `focus` | stable |
| `blur` | stable |
| `selection` | stable |

**ElementEvent**: The events `<rte-editor>` sends on the page.

| Member | Status |
| --- | --- |
| `rte-blur` | stable |
| `rte-change` | stable |
| `rte-focus` | stable |
| `rte-open` | experimental |
| `rte-ready` | stable |
| `rte-selection` | stable |

**Command**: Every named command of the standard editor and the opt-in plugins (`editor.commands.run(name)`).

| Member | Status |
| --- | --- |
| `anchor.set` | experimental |
| `anchor.targets` | experimental |
| `block.align` | stable |
| `block.code` | stable |
| `block.details` | experimental |
| `block.direction` | stable |
| `block.heading` | stable |
| `block.indent` | stable |
| `block.outdent` | stable |
| `block.paragraph` | stable |
| `block.quote` | stable |
| `block.rule` | stable |
| `code.copy` | experimental |
| `code.indent` | experimental |
| `code.language` | experimental |
| `code.outdent` | experimental |
| `details.backspace` | experimental |
| `details.enter` | experimental |
| `details.toggle` | experimental |
| `document.setHtml` | stable |
| `embed.fromLink` | experimental |
| `embed.insert` | experimental |
| `find.close` | stable |
| `find.next` | stable |
| `find.open` | stable |
| `find.previous` | stable |
| `find.replace` | stable |
| `find.replaceAll` | stable |
| `find.set` | stable |
| `find.toggle` | stable |
| `font.family` | experimental |
| `font.size` | experimental |
| `footnote.goto` | experimental |
| `footnote.insert` | experimental |
| `format.background` | stable |
| `format.bold` | stable |
| `format.clear` | stable |
| `format.code` | stable |
| `format.color` | stable |
| `format.highlight` | stable |
| `format.italic` | stable |
| `format.strike` | stable |
| `format.subscript` | stable |
| `format.superscript` | stable |
| `format.underline` | stable |
| `history.redo` | stable |
| `history.undo` | stable |
| `image.insert` | stable |
| `image.update` | stable |
| `image.upload` | experimental |
| `image.upload.cancel` | experimental |
| `image.upload.done` | experimental |
| `image.upload.pick` | experimental |
| `image.upload.retry` | experimental |
| `image.upload.update` | experimental |
| `link.open` | experimental |
| `link.remove` | stable |
| `link.set` | stable |
| `list.bulleted` | stable |
| `list.checklist` | experimental |
| `list.definition` | experimental |
| `list.indent` | stable |
| `list.numbered` | stable |
| `list.outdent` | stable |
| `list.paragraph` | stable |
| `list.start` | stable |
| `list.style` | stable |
| `list.toggleChecked` | experimental |
| `markdown.copy` | experimental |
| `style.block` | experimental |
| `style.inline` | experimental |
| `table.border` | experimental |
| `table.borderBottom` | experimental |
| `table.borderLeft` | experimental |
| `table.borderRight` | experimental |
| `table.borderTop` | experimental |
| `table.cellAlign` | stable |
| `table.cellBackground` | experimental |
| `table.cellBorder` | experimental |
| `table.cellVerticalAlign` | experimental |
| `table.columnAfter` | stable |
| `table.columnBefore` | stable |
| `table.columnWidth` | experimental |
| `table.delete` | stable |
| `table.deleteColumn` | stable |
| `table.deleteRow` | stable |
| `table.equalWidths` | experimental |
| `table.header` | stable |
| `table.headerColumn` | stable |
| `table.insert` | stable |
| `table.mergeCells` | stable |
| `table.moveColumn` | experimental |
| `table.moveRow` | experimental |
| `table.nextCell` | stable |
| `table.previousCell` | stable |
| `table.properties` | experimental |
| `table.rowAfter` | stable |
| `table.rowBefore` | stable |
| `table.rowHeight` | experimental |
| `table.sort` | experimental |
| `table.splitCell` | stable |
| `text.insert` | stable |

**WarningCode**: The codes a warning carries to `onWarning`, which a host can switch on.

| Member | Status |
| --- | --- |
| `plugin-failed` | stable |
| `plugin-rejected` | stable |
| `plugin-message` | stable |
| `key-conflict` | stable |
| `content-too-long` | stable |
| `content-unreadable` | stable |
| `copy-failed` | stable |
| `upload-failed` | stable |
| `image-needs-alt` | stable |
| `bad-option` | stable |
| `missing-label` | stable |
| `late-options` | stable |
| `listener-failed` | stable |
| `unsupported-browser` | stable |
| `large-document` | experimental |
| `deprecated` | stable |

**Token**: The CSS custom properties the interface and the themes read and write.

| Member | Status |
| --- | --- |
| `--rte-accent` | stable |
| `--rte-accent-fg` | stable |
| `--rte-accent-subtle` | stable |
| `--rte-bg` | stable |
| `--rte-border` | stable |
| `--rte-border-subtle` | stable |
| `--rte-border-width` | stable |
| `--rte-brand` | stable |
| `--rte-brand-text` | stable |
| `--rte-control-active` | stable |
| `--rte-control-hover` | stable |
| `--rte-control-size` | stable |
| `--rte-danger` | stable |
| `--rte-fg` | stable |
| `--rte-fg-muted` | stable |
| `--rte-focus-color` | stable |
| `--rte-focus-offset` | stable |
| `--rte-focus-width` | stable |
| `--rte-font-content` | stable |
| `--rte-font-heading` | stable |
| `--rte-font-mono` | stable |
| `--rte-font-size` | stable |
| `--rte-font-ui` | stable |
| `--rte-line-height` | stable |
| `--rte-motion-duration` | stable |
| `--rte-motion-scale` | stable |
| `--rte-radius-m` | stable |
| `--rte-radius-s` | stable |
| `--rte-selection-bg` | stable |
| `--rte-shadow-popover` | stable |
| `--rte-space-1` | stable |
| `--rte-space-2` | stable |
| `--rte-space-3` | stable |
| `--rte-space-4` | stable |
| `--rte-surface` | stable |
| `--rte-surface-raised` | stable |

<!-- stability:end -->
