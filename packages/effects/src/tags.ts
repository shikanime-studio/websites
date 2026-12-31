/** What a plugin changes about a photo, to find it by. */
export const LookTags = [
  "light",
  "color",
  "detail",
  "film",
  "glitch",
  "shape",
  "frame",
  "people",
  "cosplay",
] as const;
export type LookTag = (typeof LookTags)[number];
