// A second sample plugin, written the way an outside (or paid) plugin has to be: types only from the editor. Comment threads on
// text, over the decorations plugin the app gives it. `comments.add` highlights the selected text and saves it; `comments.openAt`
// reports the thread under the caret. Style the highlight with `::highlight(comments)`.
import type { Decorations, SavedHighlight } from "./decorations/index.ts";
import type { Plugin } from "./plugin.ts";

export interface Threads {
  /** Called with each new comment: store the data with the document. */
  readonly onAdd: (id: string, saved: SavedHighlight) => void;
  /** Called when `comments.openAt` finds a thread under the caret. */
  readonly onOpen: (id: string) => void;
}

export const comments = (marks: Decorations, threads: Threads): Plugin => ({
  id: "acme.comments",
  api: ">=1 <2",
  setup(host) {
    const layer = marks.layer("comments");
    let count = 0;
    host.command<void, never>({
      name: "comments.add",
      label: "Add a comment",
      mutates: false,
      run: (ctx) => {
        const { anchor, focus } = ctx.snapshot.selection;
        const id = `comment-${count + 1}`;
        if (!layer.set(id, anchor, focus)) return false;
        count++;
        const saved = layer.save(id);
        if (saved) threads.onAdd(id, saved);
        return true;
      },
    });
    host.command<void, never>({
      name: "comments.openAt",
      label: "Open the comment here",
      mutates: false,
      run: (ctx) => {
        const [id] = layer.at(ctx.snapshot.selection.focus);
        if (id === undefined) return false;
        threads.onOpen(id);
        return true;
      },
    });
  },
});
