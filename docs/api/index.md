---
title: "API reference"
description: "Every export of every package, the options, events, commands, warning codes, style tokens and the plugin API."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

Written from the built packages at each release, so it is the API of the version it is published with. Every name is on a page; a name that is exported but not described is listed as undocumented in `index.json`, and a check fails for it.

## By topic

- [Options](options): what `createEditor` takes.
- [Events](events): what the editor reports, and the element's events.
- [Commands](commands): every command by name.
- [Warning codes](warnings): what `onWarning` is given.
- [Style tokens](tokens): the CSS custom properties.
- [Plugin API](plugin-api): the plugin, the host, the hooks and the toolkit.
- [Stability](STABILITY): which of these are stable.

## By package

| Package | What it is | Names |
| --- | --- | --- |
| [`@rathkit/rte-angular`](rte-angular) | The editor for Angular: a directive, signals and an Angular forms value accessor over the headless layer, with no editor or accessibility logic of its own. | 6 |
| [`@rathkit/rte-compat-ckeditor`](rte-compat-ckeditor) | Moves a page off CKEditor 5 in steps: builds the editor from a CKEditor 5 settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-core`](rte-compat-core) | The shared part of the compatibility packages: a table of what each setting of another editor comes to here, and the code that builds an editor from it. | 27 |
| [`@rathkit/rte-compat-draftjs`](rte-compat-draftjs) | Moves a page off Draft.js in steps: builds the editor from a Draft.js settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-editorjs`](rte-compat-editorjs) | Moves a page off Editor.js in steps: builds the editor from a Editor.js settings object and answers its methods and events, with a table of what each one comes to. | 4 |
| [`@rathkit/rte-compat-froala`](rte-compat-froala) | Moves a page off Froala in steps: builds the editor from a Froala settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-jodit`](rte-compat-jodit) | Moves a page off Jodit in steps: builds the editor from a Jodit settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-lexical`](rte-compat-lexical) | Moves a page off Lexical in steps: builds the editor from a Lexical settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-plate`](rte-compat-plate) | Moves a page off Plate in steps: builds the editor from a Plate settings object and answers its methods and events, with a table of what each one comes to. | 2 |
| [`@rathkit/rte-compat-prosemirror`](rte-compat-prosemirror) | Moves a page off ProseMirror in steps: builds the editor from a ProseMirror settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-quill`](rte-compat-quill) | Moves a page off Quill in steps: builds the editor from a Quill settings object and answers its methods and events, with a table of what each one comes to. | 5 |
| [`@rathkit/rte-compat-slate`](rte-compat-slate) | Moves a page off Slate in steps: builds the editor from a Slate settings object and answers its methods and events, with a table of what each one comes to. | 2 |
| [`@rathkit/rte-compat-summernote`](rte-compat-summernote) | Moves a page off Summernote in steps: builds the editor from a Summernote settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-tinymce`](rte-compat-tinymce) | Moves a page off TinyMCE in steps: builds the editor from a TinyMCE settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-tiptap`](rte-compat-tiptap) | Moves a page off Tiptap in steps: builds the editor from a Tiptap settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-compat-toastui`](rte-compat-toastui) | Moves a page off Toast UI Editor in steps: builds the editor from a Toast UI Editor settings object and answers its methods and events, with a table of what each one comes to. | 3 |
| [`@rathkit/rte-compat-trix`](rte-compat-trix) | Moves a page off Trix in steps: builds the editor from a Trix settings object and answers its methods and events, with a table of what each one comes to. | 1 |
| [`@rathkit/rte-core`](rte-core) | Document model, transforms, commands, view layer and plugin API for Rathkit RTE. | 369 |
| [`@rathkit/rte-element`](rte-element) | The editor as a custom element, <rte-editor>, for any page or framework: form-associated, with properties, attributes and events. | 4 |
| [`@rathkit/rte-headless`](rte-headless) | How a toolbar, menu, dialog or announcement should behave for keyboard and assistive technology, with no markup or CSS of its own. | 34 |
| [`@rathkit/rte-icons`](rte-icons) | The icons the editor interface uses, one SVG string each. | 49 |
| [`@rathkit/rte-jquery`](rte-jquery) | The editor for jQuery: $(el).rteEditor(options) over the custom element, with rte:change events. | 2 |
| [`@rathkit/rte-react`](rte-react) | The editor for React: a component and hooks over the headless layer, with no editor or accessibility logic of its own. | 7 |
| [`@rathkit/rte-server`](rte-server) | A reference server for the editor: image uploads, link checks and the clean-up of HTML before it is stored, on node:http. | 33 |
| [`@rathkit/rte-svelte`](rte-svelte) | The editor for Svelte: stores and an action over the headless layer, with no editor or accessibility logic of its own. | 4 |
| [`@rathkit/rte-themes`](rte-themes) | Preset themes for the Rathkit RTE interface: design token values, as plain CSS. | 4 |
| [`@rathkit/rte-ui`](rte-ui) | The styled editor interface: a toolbar and dialogs on the headless layer, themeable with tokens, presets, icons and messages. | 18 |
| [`@rathkit/rte-vue`](rte-vue) | The editor for Vue: a component and composables over the headless layer, with no editor or accessibility logic of its own. | 5 |
