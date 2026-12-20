import "@rathkit/rte-element/define";
import "@rathkit/rte-ui/element/define";
import "@rathkit/rte-ui/base.css";
import "@rathkit/rte-themes/light.css";

const editor = document.querySelector("rte-editor");
const output = document.querySelector("#html");

// `value` is the document as HTML. `rte-change` comes after each edit; setting `value` is not an edit.
output.textContent = editor.value;
editor.addEventListener("rte-change", (event) => {
  output.textContent = event.detail.html;
});

// The editor is form-associated: its HTML is sent under its name, and the form resets it.
document.querySelector("#post").addEventListener("submit", (event) => {
  event.preventDefault();
  console.log("body", new FormData(event.currentTarget).get("body"));
});
