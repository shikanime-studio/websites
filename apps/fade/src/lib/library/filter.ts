import type { StarCount } from "../ratings/ratings";

/** Which photos of a place are shown. */

/**
 * What photos can be told apart by, in the order it is offered. A photo has to
 * fit one of what is wanted in each group, and all groups that want something.
 */
export const Facets = {
  marks: ["picked", "unmarked", "rejected"],
  found: ["suggested", "best", "similar", "copies", "blurry", "closed"],
  edits: ["edited", "untouched"],
  types: ["raw", "photo", "video", "other"],
} as const;
export type Facet = keyof typeof Facets;
export type Trait = (typeof Facets)[Facet][number];

export const FacetNames = ["marks", "found", "edits", "types"] as const;

/** At least so many, only those without, or any. */
export type StarsWanted = "any" | "none" | Exclude<StarCount, 0>;

export interface Filter {
  /** A part of the name, however it is written. */
  readonly name: string;
  readonly stars: StarsWanted;
  readonly traits: ReadonlySet<Trait>;
}

export const NoFilter: Filter = { name: "", stars: "any", traits: new Set() };

/** What a filter looks at. */
export interface Filtered {
  readonly name: string;
  readonly stars: StarCount;
  readonly traits: ReadonlySet<Trait>;
}

const plain = (text: string) => text.trim().normalize("NFC").toLowerCase();

const hasStars = (stars: StarCount, wanted: StarsWanted): boolean => {
  if (wanted === "any") return true;
  return wanted === "none" ? stars === 0 : stars >= wanted;
};

const wantedOf = ({ traits }: Filter, facet: Facet): readonly Trait[] =>
  Facets[facet].filter((trait) => traits.has(trait));

/** Whether a filter wants something of this group. */
export const asksFor = (filter: Filter, facet: Facet): boolean =>
  wantedOf(filter, facet).length > 0;

export const isShown = (photo: Filtered, filter: Filter): boolean =>
  plain(photo.name).includes(plain(filter.name)) &&
  hasStars(photo.stars, filter.stars) &&
  FacetNames.every((facet) => {
    const wanted = wantedOf(filter, facet);
    return wanted.length === 0 || wanted.some((one) => photo.traits.has(one));
  });

/** How many things a filter asks for. With none, it shows everything. */
export const countAsked = ({ name, stars, traits }: Filter): number =>
  (plain(name) === "" ? 0 : 1) + (stars === "any" ? 0 : 1) + traits.size;

export const withTrait = (filter: Filter, trait: Trait): Filter => {
  const traits = new Set(filter.traits);
  if (!traits.delete(trait)) traits.add(trait);
  return { ...filter, traits };
};

/** What kind of file it is, by its media type. Only raw files have an `x-`. */
export function typeOf(mimeType: string | undefined): Trait {
  if (mimeType?.startsWith("image/x-")) return "raw";
  if (mimeType?.startsWith("image/")) return "photo";
  return mimeType?.startsWith("video/") ? "video" : "other";
}
