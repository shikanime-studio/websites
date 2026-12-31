/** The attributes of what the search points at in Fade. */

/** One slider of a tool. */
export const SliderAttribute = "data-slider";
export const sliderId = (tool: string, param: string): string =>
  `${tool}.${param}`;
/** One version of the edits. */
export const VersionAttribute = "data-version";
/** A folded panel, which is only its name. */
export const FoldedAttribute = "data-folded-panel";
/** One of the editor's own keys in the header. */
export const KeyAttribute = "data-key";
export type Key = "ask" | "layouts" | "versions";
/** One project in the list of them. */
export const ProjectAttribute = "data-project";
