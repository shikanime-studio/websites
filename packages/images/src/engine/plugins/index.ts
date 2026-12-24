import type { RenderPlugin } from "../plugin";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { light } from "./light";
import { pixelSort } from "./pixel-sort";

export { color, colorTone, light, pixelSort };

/** In the order they run. Whole-image passes follow the color plugins. */
export const builtinPlugins: readonly RenderPlugin[] = [
  light,
  color,
  colorTone,
  pixelSort,
];
