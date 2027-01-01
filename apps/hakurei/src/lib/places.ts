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

/** Those that one can look at through the window at the top of the page. */
export const seen = [
  "shrine",
  "village",
  "lake",
  "netherworld",
] as const satisfies readonly Place[];

export type Seen = (typeof seen)[number];
