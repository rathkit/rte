import { RteEditor, useCommand } from "@rathkit/rte-react";
import { useState } from "react";

function BoldButton({ editor }) {
  // The command's state follows the selection: `active` when the text at the caret is bold.
  const bold = useCommand(editor, "format.bold");
  return (
    <button type="button" aria-pressed={bold.active} disabled={!bold.enabled} onClick={() => editor.commands.run("format.bold")}>
      Bold
    </button>
  );
}

export function App() {
  const [editor, setEditor] = useState();
  const [html, setHtml] = useState("<p>Start here</p>");
  return (
    <main>
      <h1>Rathkit RTE</h1>
      <BoldButton editor={editor} />
      {/* defaultValue is read once; later, call editor.setHtml. onChange gets the HTML after each edit. */}
      <RteEditor label="Body" defaultValue={html} onReady={setEditor} onChange={setHtml} />
      <h2>The HTML</h2>
      <output id="html">{html}</output>
    </main>
  );
}
