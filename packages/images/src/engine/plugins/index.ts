import type { RenderPlugin } from "../plugin";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { curve } from "./curve";
import { light } from "./light";
import { mixer } from "./mixer";
import { pixelSort } from "./pixel-sort";

export { color, colorTone, curve, light, mixer, pixelSort };
export { curveAt, CurveChannels, CurveKnots, curveThrough } from "./curve";

/** In the order they run. Whole-image passes follow the color plugins. */
export const builtinPlugins: readonly RenderPlugin[] = [
  light,
  curve,
  color,
  mixer,
  colorTone,
  pixelSort,
];
