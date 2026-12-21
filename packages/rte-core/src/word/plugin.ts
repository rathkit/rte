// Reads the markup word processors write for lists (paragraphs with markers, list-definition attributes) as real lists.
import type { Plugin } from "../plugin.ts";
import { wordRecognizer } from "./recognizer.ts";

/** The Word plugin: reads lists the way word processors write them into the lists the editor has. It is in the standard editor. */
export function word(): Plugin {
  return {
    id: "rathkit.word",
    api: "1",
    setup(host) {
      host.importOptions({ recognizers: [wordRecognizer] });
    },
  };
}
