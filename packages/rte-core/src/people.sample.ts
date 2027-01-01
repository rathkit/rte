// A sample mention plugin, written with public API only (it is the one in docs/guides/suggestions.md). The type check reads it, so the
// document cannot drift from what the package offers.
import { suggest, type Suggestion } from "./suggest/index.ts";

interface Person extends Suggestion {
  readonly handle: string;
}

export const mentions = (find: (query: string, signal: AbortSignal) => Promise<readonly Person[]>) =>
  suggest<Person>({
    trigger: "@",
    label: "People",
    search: find,
    insert: (person) => ({ text: `@${person.handle}`, href: `/people/${encodeURIComponent(person.handle)}` }),
  });
