// Counting what is in a document, for a status line. A word is a run of letters, marks and digits (with apostrophes and hyphens inside it
// counting as part of it); text is counted as written, so a line break or an image is not a character.
import { inlineText, type Block, type Doc } from "./model.ts";
import { containerPaths, getContent, type Selection } from "./path.ts";
import { selectedText } from "./edit.ts";

/** The number of words and of characters (spaces included) in the document. */
export interface Counts {
  readonly words: number;
  /** Characters including spaces. */
  readonly characters: number;
}

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’\-‑][\p{L}\p{M}\p{N}]+)*/gu;

/** The words and characters in a piece of text. */
export function countText(text: string): Counts {
  const clean = text.replace(/￼/g, "").replace(/\n/g, " ");
  return { words: (clean.match(WORD) ?? []).length, characters: [...clean.trim()].length };
}

/** What each block counted last time (blocks are never changed once made, and an edit keeps the blocks it did not touch), made when first needed. */
let counted: WeakMap<Block, Counts> | undefined;

/** The words and characters in the whole document. Containers (paragraphs, list items, cells) are counted as separate runs of text; a block is counted once, however many edits come after. */
export function countDocument(doc: Doc): Counts {
  let words = 0;
  let characters = 0;
  for (const block of doc.blocks) {
    let c = (counted ??= new WeakMap()).get(block);
    if (!c) {
      let w = 0;
      let ch = 0;
      const alone: Doc = { ...doc, blocks: [block] };
      for (const path of containerPaths(alone)) {
        const part = countText(inlineText(getContent(alone, path)));
        w += part.words;
        ch += part.characters;
      }
      counted.set(block, (c = { words: w, characters: ch }));
    }
    words += c.words;
    characters += c.characters;
  }
  return { words, characters };
}

/** The words and characters in the selected text; zero for a caret. */
export function countSelection(doc: Doc, sel: Selection): Counts {
  return countText(selectedText(doc, sel));
}

/** How much text the document holds, counting every character (spaces and line breaks too) and an image as one. Used for length limits. */
export function textLength(doc: Doc): number {
  let total = 0;
  for (const path of containerPaths(doc)) total += inlineText(getContent(doc, path)).length;
  return total;
}
