import type { TroubleWords } from "@shikanime-studio/design";

/** What of the photo and its project something can be wrong with. */
export type TroubleSpot = "photos" | "edits" | "effects" | "export";

/** Something that stays wrong, and is told where it matters. */
export interface Trouble extends TroubleWords {
  readonly id: string;
  /** What is wrong in three words at most: "Not synced". */
  readonly label: string;
  readonly spot: TroubleSpot;
  /**
   * Whether the place says it by itself, as what is greyed does. Then only its
   * title carries the warning sign.
   */
  readonly isToldThere?: boolean;
}

/** What is wrong on the page, under the key of who tells it. */
export type Troubles = ReadonlyMap<string, Trouble>;

export const none: Troubles = new Map();

/** Tells of something wrong, or anew in its old place. */
export const tell = (
  troubles: Troubles,
  key: string,
  trouble: Trouble,
): Troubles => new Map(troubles).set(key, trouble);

export const takeBack = (troubles: Troubles, key: string): Troubles =>
  new Map([...troubles].filter(([other]) => other !== key));

/**
 * The spots that a tile shows, by the id of its panel. The tabs of a phone have
 * the same ids. All else has nothing that could be wrong.
 */
const spotsIn: Readonly<Record<string, readonly TroubleSpot[]>> = {
  preview: ["photos"],
  tools: ["edits", "effects"],
  frame: ["edits"],
  effects: ["edits", "effects"],
  color: ["edits"],
  people: ["edits"],
  retouch: ["edits"],
  export: ["export"],
};

/** What is wrong in a tile, the first ones first. */
export const troublesIn = (
  troubles: Troubles,
  tile: string,
): readonly Trouble[] =>
  [...troubles.values()].filter(({ spot }) => spotsIn[tile]?.includes(spot));

/** All of it, as one text for the bubble of a title. */
export const inOneText = (troubles: readonly Trouble[]): string =>
  troubles
    .flatMap(({ what, help }) => (help === undefined ? [what] : [what, help]))
    .join(" ");
