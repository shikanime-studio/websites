import type { Source } from "./source";
import { wikidata } from "./wikidata";

/** What feeds Reiya. A new source is added here, and read from then on. */
export const all: readonly Source[] = [wikidata];
