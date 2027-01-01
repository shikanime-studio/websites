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

/** Without these there is no other way, so the user is warned at the start. */
export const VitalFeatures = ["edits", "copies", "projects"] as const;
export type VitalFeature = (typeof VitalFeatures)[number];
