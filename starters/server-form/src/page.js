import "@rathkit/rte-element/define";
import "@rathkit/rte-ui/element/define";
import "@rathkit/rte-ui/base.css";
import "@rathkit/rte-themes/light.css";

const editor = document.querySelector("rte-editor");
const output = document.querySelector("#html");

// The page works as a plain form without this script's help: the editor is form-associated, so its HTML is sent under its name when the form is
// posted. This only shows the HTML under the editor, as the other starters do.
output.textContent = editor.value;
editor.addEventListener("rte-change", (event) => {
  output.textContent = event.detail.html;
});
