/** The regions of Gensokyo, in the order that one walks through them. */
export const places = [
  "shrine",
  "village",
  "forest",
  "lake",
  "mansion",
  "mountain",
  "hell",
  "netherworld",
  "bamboo",
  "muenzuka",
] as const;

export type Place = (typeof places)[number];
