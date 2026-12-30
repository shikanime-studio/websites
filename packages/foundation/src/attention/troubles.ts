import type { Trouble } from "@shikanime-studio/design";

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

/** Each once, however many places tell of it, and the first ones first. */
export const listed = (troubles: Troubles): readonly Trouble[] => [
  ...new Map(Array.from(troubles.values(), (one) => [one.id, one])).values(),
];
