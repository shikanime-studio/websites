/** What Fade asks of a browser, by what a person does with it. */
export const Features = [
  "edits",
  "folders",
  "watching",
  "copies",
  "projects",
  "saving",
  "webp",
  "asking",
] as const;
export type Feature = (typeof Features)[number];
