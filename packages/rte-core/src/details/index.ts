// @rathkit/rte-core/details: collapsible sections (`<details>` and `<summary>`): make and remove them, open and close them, and the keys.
import type { Plugin } from "../plugin.ts";
import { detailsEngine } from "./plugin.ts";
import { detailsView } from "./view.ts";

export { createSummaryRepair, DETAILS_ID, sectionAt, setSectionOpen, unwrapSection, wrapInSection } from "./plugin.ts";

/** The collapsible sections plugin, with its part on the page. (`./plugin.ts` is the same without the page part.) */
export const details = (): Plugin => ({ ...detailsEngine(), view: detailsView });
