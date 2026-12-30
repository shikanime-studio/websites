import type { Filter, Trait } from "./filter";
import { NoFilter } from "./filter";

/** Photos that someone often wants to choose at once, by what they have. */

const having = (trait: Trait): Filter => ({
  ...NoFilter,
  traits: new Set([trait]),
});

export const ReadyFilters = {
  picked: having("picked"),
  rejected: having("rejected"),
  rated: { ...NoFilter, stars: 1 },
  unrated: { ...NoFilter, stars: "none" },
  suggested: having("suggested"),
  best: having("best"),
  similar: having("similar"),
  copies: having("copies"),
  blurry: having("blurry"),
  closed: having("closed"),
  edited: having("edited"),
  untouched: having("untouched"),
} as const satisfies Readonly<Record<string, Filter>>;
export type ReadyFilter = keyof typeof ReadyFilters;

/** Those that are offered together. */
export const ReadyGroups = [
  ["picked", "rejected", "rated", "unrated"],
  ["suggested", "best", "similar", "copies", "blurry", "closed"],
  ["edited", "untouched"],
] as const satisfies readonly (readonly ReadyFilter[])[];
