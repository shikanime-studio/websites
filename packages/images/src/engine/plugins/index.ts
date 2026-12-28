import type { RenderPlugin } from "../plugin";
import { channels } from "./channels";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { crop } from "./crop";
import { curve } from "./curve";
import { grain } from "./grain";
import { lens } from "./lens";
import { light } from "./light";
import { mixer } from "./mixer";
import { noise } from "./noise";
import { pixelSort } from "./pixel-sort";
import { presence } from "./presence";
import { saturation } from "./saturation";
import { sharpen } from "./sharpen";
import { vignette } from "./vignette";
import { wheels } from "./wheels";

export { channels, color, colorTone, crop, curve, grain, lens, light, mixer, noise, pixelSort, presence, saturation, sharpen, vignette, wheels };
export { cropValues, frameCrop, SmallestCrop } from "./crop";
export type { CropParams } from "./crop";
export { controlCurveAt, curveAt, CurveChannels, CurveKnots, curveThrough } from "./curve";

/** In the order they run: the frame and the lens first. Whole-image passes follow the color plugins. */
export const builtinPlugins: readonly RenderPlugin[] = [
  crop,
  lens,
  light,
  wheels,
  channels,
  curve,
  color,
  mixer,
  saturation,
  colorTone,
  vignette,
  noise,
  presence,
  sharpen,
  pixelSort,
  grain,
];
