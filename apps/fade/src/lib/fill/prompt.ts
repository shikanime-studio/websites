/** What a model is told, in English, as models know that best. */

const Removed =
  "what would be seen there if the thing in it had never been there";

export const promptFor = (wanted: string): string =>
  [
    "The first picture is a part of a photo. The second one shows in white which area of it to replace.",
    `Replace that area with ${wanted.trim() === "" ? Removed : `this: ${wanted.trim()}`}.`,
    "Go on with the light, the perspective, the sharpness and the grain of the photo, so that no edge shows.",
    "Leave everything outside of the white area exactly as it is, at the same place and in the same size.",
    "Answer with the whole first picture, without the second one.",
  ].join(" ");
