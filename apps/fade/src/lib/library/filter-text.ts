import type { Filter, StarsWanted, Trait } from "./filter";
import { FacetNames, Facets, NoFilter } from "./filter";

/**
 * A filter as a short text, for the address: `stars-3.picked.raw`. A name that
 * is looked for is not in there, as the address is sent to the server.
 */

const Between = ".";
const Traits: readonly Trait[] = FacetNames.flatMap((facet) => Facets[facet]);
const Stars = new Map<string, StarsWanted>(
  (["none", 1, 2, 3, 4, 5] as const).map((stars) => [`stars-${stars}`, stars]),
);

/** Empty when it shows everything. */
export const filterText = ({ stars, traits }: Filter): string =>
  [
    ...(stars === "any" ? [] : [`stars-${stars}`]),
    ...Traits.filter((trait) => traits.has(trait)),
  ].join(Between);

/** What is not known, as from another version of Fade, asks for nothing. */
export function filterIn(text: string): Filter {
  const words = text.split(Between);
  const stars = words.map((word) => Stars.get(word)).find(Boolean);
  return {
    ...NoFilter,
    stars: stars ?? NoFilter.stars,
    traits: new Set(Traits.filter((trait) => words.includes(trait))),
  };
}
