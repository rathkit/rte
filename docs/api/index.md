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
| [`@rathkit/rte-compat-ckeditor`](rte-compat-ckeditor) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-core`](rte-compat-core) | The shared part of the compatibility packages: a table of what each setting of another editor comes to here, and the code that builds an editor from it. | 27 |
| [`@rathkit/rte-compat-draftjs`](rte-compat-draftjs) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-editorjs`](rte-compat-editorjs) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 4 |
| [`@rathkit/rte-compat-froala`](rte-compat-froala) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-jodit`](rte-compat-jodit) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-lexical`](rte-compat-lexical) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-plate`](rte-compat-plate) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 2 |
| [`@rathkit/rte-compat-prosemirror`](rte-compat-prosemirror) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-quill`](rte-compat-quill) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 5 |
| [`@rathkit/rte-compat-slate`](rte-compat-slate) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 2 |
| [`@rathkit/rte-compat-summernote`](rte-compat-summernote) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-tinymce`](rte-compat-tinymce) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-tiptap`](rte-compat-tiptap) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
| [`@rathkit/rte-compat-toastui`](rte-compat-toastui) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 3 |
| [`@rathkit/rte-compat-trix`](rte-compat-trix) | A compatibility package: moves a page to this editor in steps, from the settings the page already has. | 1 |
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
