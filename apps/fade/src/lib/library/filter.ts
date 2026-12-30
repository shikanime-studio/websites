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

/** The parts of a shoot that are one press away: what was marked, or edited. */
export const Views = ["all", "picked", "rejected", "edited"] as const;
export type View = (typeof Views)[number];

const ViewFacets = ["marks", "edits"] as const satisfies readonly Facet[];

/** The view that a filter is in. It can ask for more besides. */
export const viewOf = ({ traits }: Filter): View =>
  Views.find((view) => view !== "all" && traits.has(view)) ?? "all";

/** Another view, with what else the filter asks for. */
export function withView(filter: Filter, view: View): Filter {
  const seen = new Set<Trait>(ViewFacets.flatMap((facet) => Facets[facet]));
  const others = [...filter.traits].filter((trait) => !seen.has(trait));
  return {
    ...filter,
    traits: new Set(view === "all" ? others : [...others, view]),
  };
}

/** What someone who goes through a shoot has left to do. */
export const Undone = ["unmarked", "untouched"] as const satisfies Trait[];

/**
 * Only what is still to do, or that no more. It ends a view, as nothing is both
 * picked and not marked.
 */
export const withUndone = (
  filter: Filter,
  undone: (typeof Undone)[number],
): Filter =>
  withTrait(
    viewOf(filter) === "all" ? filter : withView(filter, "all"),
    undone,
  );

/** How many things a filter asks for besides its view. */
export const countBesides = (filter: Filter): number =>
  countAsked(filter) - (viewOf(filter) === "all" ? 0 : 1);

/** What kind of file it is, by its media type. Only raw files have an `x-`. */
export function typeOf(mimeType: string | undefined): Trait {
  if (mimeType?.startsWith("image/x-")) return "raw";
  if (mimeType?.startsWith("image/")) return "photo";
  return mimeType?.startsWith("video/") ? "video" : "other";
}
