import type { RenderPlugin } from "../plugin";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { crop } from "./crop";
import { curve } from "./curve";
import { grain } from "./grain";
import { light } from "./light";
import { mixer } from "./mixer";
import { noise } from "./noise";
import { pixelSort } from "./pixel-sort";
import { presence } from "./presence";
import { sharpen } from "./sharpen";
import { vignette } from "./vignette";

export { color, colorTone, crop, curve, grain, light, mixer, noise, pixelSort, presence, sharpen, vignette };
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
  vignette,
  noise,
  presence,
  sharpen,
  pixelSort,
  grain,
];
