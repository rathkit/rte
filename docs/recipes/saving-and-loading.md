# Recipe: saving and loading

The editor keeps nothing anywhere: no `localStorage`, no cookies, no requests of its own. A document goes in as HTML and comes out as HTML,
and what to do between is yours. This page loads a note from a server, saves it as it is edited, and says what to do when the save fails.

The server side of it is one route that takes HTML and stores it. [SERVER.md](SERVER.md) has a ready-made one that cleans the HTML before
it is stored, and that is the route to use: **a server must clean what it is sent**, because the editor's own cleaning runs in a browser
that anyone can bypass. See [CONTENT-POLICY.md](CONTENT-POLICY.md).

```js page:saving
import { createEditor } from "@rathkit/rte-core/standard";

const element = document.querySelector("#editor"); // <div id="editor" aria-label="Note"></div>
const status = document.querySelector("#status"); //  <p id="status" role="status"></p>
const url = "/api/notes/42";

// Load. The stored HTML is read like anything pasted, so it is cleaned again on the way in.
const response = await fetch(url);
const stored = response.ok ? await response.text() : "";
const editor = createEditor({ element, html: stored || "<p></p>" });

// Save. One request at a time, and the latest HTML when it is the turn: typing faster than the server answers makes one more save, not many.
let saved = editor.getHtml();
let busy = false;
const save = async () => {
  if (busy) return;
  busy = true;
  try {
    for (let html = editor.getHtml(); html !== saved; html = editor.getHtml()) {
      status.textContent = "Saving…";
      const result = await fetch(url, { method: "PUT", headers: { "content-type": "text/html" }, body: html });
      if (!result.ok) throw new Error(String(result.status));
      saved = html;
    }
    status.textContent = "Saved";
  } catch {
    status.textContent = "Not saved. Trying again at the next change.";
  } finally {
    busy = false;
  }
};

let timer;
editor.on("change", () => {
  status.textContent = "Changed";
  clearTimeout(timer);
  timer = setTimeout(save, 800); // wait for a pause in typing
});
editor.on("blur", () => { clearTimeout(timer); void save(); }); // and when the person leaves the editor
```

- **`change` is what a person did.** Loading a document with `editor.setHtml(html)`, or setting the starting HTML, is not a change, so
  loading never starts a save of what was just loaded.
- **Compare with what was saved, not with what was typed.** An edit that leaves the HTML as it was is no change, and a save that failed
  leaves `saved` behind, so the next `save` sends the whole document again; nothing is lost to a failed request.
- **Leaving the page.** A request started when the page is closing may be cut off. Save on `blur` as above, and for the last chance send
  the HTML with `navigator.sendBeacon(url, new Blob([editor.getHtml()], { type: "text/html" }))` from a `visibilitychange` listener
  when `document.visibilityState` is `"hidden"`; the route then has to accept `POST` as well as `PUT`.
- **Two people, one note.** Saving the latest HTML over the stored one loses the other person's edit. If that matters, send the version
  you loaded (`If-Match` with an entity tag) and have the server answer `412` when it has moved on; then load the new HTML with `setHtml` and
  let the person decide. Merging two HTML documents is not something the editor does.

## Other formats

HTML is what the editor reads and writes everywhere, and it is the one to store. Markdown is a separate entry point
(`@rathkit/rte-core/markdown`, see [MARKDOWN.md](MARKDOWN.md)), and a document stored as Markdown loses what Markdown cannot say: colors,
alignment, merged cells. [EXPORT.md](EXPORT.md) lists what each format keeps.
