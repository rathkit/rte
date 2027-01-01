# @rathkit/rte-angular

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor for Angular: a standalone directive, signals, and a forms value accessor. Typing does not trigger change detection in your views.

## Install

```sh
npm install @rathkit/rte-angular@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

## Example

```ts
import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { RteEditor, commandState } from "@rathkit/rte-angular";
import type { Editor } from "@rathkit/rte-core/dom";

@Component({
  selector: "app-root",
  imports: [RteEditor],
  template: `
    <button [attr.aria-pressed]="bold().active" (click)="editor()?.commands.run('format.bold')">Bold</button>
    <div rteEditor label="Body" defaultValue="<p>Hello</p>" (ready)="editor.set($event)" (change)="log($event)"></div>
  `,
})
export class App {
  protected readonly editor = signal<Editor | undefined>(undefined);
  protected readonly bold = commandState(this.editor, "format.bold");
  protected log(html: string): void { console.log(html); }
}

bootstrapApplication(App);
```

## Using with a coding agent

- Angular comes from your project. The package works with ahead-of-time and just-in-time builds.
- The `rteEditor` directive requires `label`. `defaultValue` and `options` are read once; `readOnly` can change at any time.
- `(change)` gives the HTML and `(ready)` the editor. `setValue(html)` on the directive (`#e="rteEditor"`) replaces the document.
- `commandState` is a signal of a command's state; run it with `commands.run(name, argument)` on the editor.
- For `ngModel`, `formControl` and `formControlName`, also import `RteValueAccessor` from `@rathkit/rte-angular/forms`. A disabled control makes the editor read-only.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Angular guide](https://rathkit.com/docs/rte/angular/) · [API reference](https://rathkit.com/docs/rte/api/rte-angular/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.1/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
