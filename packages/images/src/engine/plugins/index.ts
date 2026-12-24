import type { RenderPlugin } from "../plugin";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { crop } from "./crop";
import { curve } from "./curve";
import { light } from "./light";
import { mixer } from "./mixer";
import { pixelSort } from "./pixel-sort";

export { color, colorTone, crop, curve, light, mixer, pixelSort };
export { frameCrop, SmallestCrop } from "./crop";
export type { CropParams } from "./crop";
export { curveAt, CurveChannels, CurveKnots, curveThrough } from "./curve";

/** In the order they run: the frame first. Whole-image passes follow the color plugins. */
export const builtinPlugins: readonly RenderPlugin[] = [
  crop,
  light,
  curve,
  color,
  mixer,
  colorTone,
  pixelSort,
];
