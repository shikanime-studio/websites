/**
 * What a plugin gets when it says `import … from "fade"`. This is all there is
 * to know to write one. What is behind it can change; this stays.
 */

export * as Color from "./color";
export * as EditAction from "./edit-action";
export * as PhotoEffect from "./photo-effect";
export * as Picture from "./picture";
export * as Slider from "./slider";
/** Types and functions of shaders, from TypeGPU. */
export { d, std } from "typegpu";
