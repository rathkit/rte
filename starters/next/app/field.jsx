"use client";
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

// A client component: the server renders the editing surface as markup, and the browser makes the editor on it.
export function Field() {
  const [editor, setEditor] = useState();
  const [html, setHtml] = useState("<p>Start here</p>");
  return (
    <>
      <BoldButton editor={editor} />
      <RteEditor label="Body" defaultValue="<p>Start here</p>" onReady={setEditor} onChange={setHtml} />
      <h2>The HTML</h2>
      <output id="html">{html}</output>
    </>
  );
}
