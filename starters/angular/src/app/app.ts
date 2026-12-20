import { Component, signal } from "@angular/core";
import { RteEditor, commandState } from "@rathkit/rte-angular";
import type { Editor } from "@rathkit/rte-core/dom";

@Component({
  selector: "app-root",
  imports: [RteEditor],
  template: `
    <main>
      <h1>Rathkit RTE</h1>
      <button type="button" [attr.aria-pressed]="bold().active" [disabled]="!bold().enabled" (click)="run()">Bold</button>
      <!-- defaultValue is read once; later, call editor.setHtml. change gives the HTML after each edit. -->
      <div rteEditor label="Body" defaultValue="<p>Start here</p>" (ready)="editor.set($event)" (change)="html.set($event)"></div>
      <h2>The HTML</h2>
      <output id="html">{{ html() }}</output>
    </main>
  `,
})
export class App {
  editor = signal<Editor | undefined>(undefined);
  html = signal("<p>Start here</p>");
  // The command's state follows the selection: `active` when the text at the caret is bold.
  bold = commandState(this.editor, "format.bold");
  run(): void { this.editor()?.commands.run("format.bold"); }
}
