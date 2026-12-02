// The list of image uploads: one row for each file being sent (its name, a progress bar, a Cancel button) and for each that failed (why,
// a Try again button, a Remove button). It reads the list from the editor's `image.upload` command and drives `image.upload.cancel` and
// `image.upload.retry`, so it holds no upload logic of its own. The list is empty, and hidden, when nothing is being sent.
import type { ImageUpload } from "@rathkit/rte-core/images";
import type { UiEditor } from "./types.ts";

export interface UploadListOptions {
  readonly editor: UiEditor;
  /** Makes an element a named part of the interface. */
  readonly part: <E extends HTMLElement>(el: E, name: string) => E;
  readonly message: (key: string, fallback?: string, values?: Record<string, string | number>) => string;
  readonly announce: (message: string) => void;
}

export interface UploadList {
  readonly element: HTMLElement;
  /** Words may have changed (a different language, say): write them again. */
  refresh(): void;
  destroy(): void;
}

interface Row { readonly li: HTMLElement; readonly name: HTMLElement; readonly bar: HTMLProgressElement; readonly note: HTMLElement; readonly cancel: HTMLButtonElement; readonly retry: HTMLButtonElement; upload: ImageUpload }

export function createUploadList(options: UploadListOptions): UploadList {
  const { editor, part, message } = options;
  const list = part(document.createElement("ul"), "uploads");
  list.hidden = true;
  const rows = new Map<number, Row>();
  const said = new Set<number>();
  /** Ids the person cancelled or removed, so that their going is not announced as "uploaded". */
  const dismissed = new Set<number>();

  const button = (): HTMLButtonElement => {
    const b = part(document.createElement("button"), "action");
    b.type = "button";
    return b;
  };
  const words = (row: Row): void => {
    const { upload } = row;
    const failed = upload.status === "failed";
    row.cancel.textContent = message(failed ? "uploads.remove" : "uploads.cancel");
    row.cancel.setAttribute("aria-label", message(failed ? "uploads.removeNamed" : "uploads.cancelNamed", "", { name: upload.name }));
    row.retry.textContent = message("uploads.retry");
    row.retry.setAttribute("aria-label", message("uploads.retryNamed", "", { name: upload.name }));
    row.retry.hidden = !failed;
    row.bar.hidden = failed;
    row.bar.value = upload.progress;
    row.bar.setAttribute("aria-label", message("uploads.progress", "", { name: upload.name }));
    // A file that does not report how far it has got shows an unfilled bar, so the bar says only what is known.
    row.note.textContent = failed ? message("uploads.failed", "", { name: upload.name, error: upload.error ?? "" })
      : upload.progress > 0 ? message("uploads.percent", "", { percent: Math.round(upload.progress * 100) }) : message("uploads.sending");
    row.name.textContent = upload.name;
  };
  const make = (upload: ImageUpload): Row => {
    const li = part(document.createElement("li"), "upload");
    const name = part(document.createElement("span"), "upload-name");
    const bar = part(document.createElement("progress"), "upload-bar");
    bar.max = 1;
    const note = part(document.createElement("span"), "upload-note");
    const cancel = button();
    const retry = button();
    cancel.addEventListener("click", () => { dismissed.add(upload.id); editor.commands.run("image.upload.cancel", { id: upload.id }); });
    retry.addEventListener("click", () => { editor.commands.run("image.upload.retry", { id: upload.id }); });
    li.append(name, bar, note, retry, cancel);
    return { li, name, bar, note, cancel, retry, upload };
  };

  const render = (): void => {
    const now = (editor.commands.state("image.upload").value as { readonly uploads: readonly ImageUpload[] } | undefined)?.uploads ?? [];
    const ids = new Set(now.map((u) => u.id));
    for (const [id, row] of rows) {
      if (ids.has(id)) continue;
      row.li.remove();
      rows.delete(id);
      // Gone without being cancelled: it was stored (and the image is in the document).
      if (!dismissed.delete(id)) options.announce(message("uploads.done", "", { name: row.upload.name }));
      said.delete(id);
    }
    for (const upload of now) {
      let row = rows.get(upload.id);
      if (!row) { row = make(upload); rows.set(upload.id, row); list.appendChild(row.li); }
      row.upload = upload;
      words(row);
      if (upload.status === "failed" && !said.has(upload.id)) { said.add(upload.id); options.announce(message("uploads.failed", "", { name: upload.name, error: upload.error ?? "" })); }
      if (upload.status === "uploading") said.delete(upload.id);
    }
    list.hidden = rows.size === 0;
  };

  const stop = editor.commands.subscribe("image.upload", render);
  render();
  return {
    element: list,
    refresh() { for (const row of rows.values()) words(row); },
    destroy() { stop(); list.remove(); rows.clear(); },
  };
}
