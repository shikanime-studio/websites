import type { RenderPlugin } from "../plugin";
import { aiFill } from "./ai-fill";
import { backdrop } from "./backdrop";
import { body } from "./body";
import { channels } from "./channels";
import { color } from "./color";
import { colorTone } from "./color-tone";
import { crop } from "./crop";
import { curve } from "./curve";
import { face } from "./face";
import { grain } from "./grain";
import { lens } from "./lens";
import { light } from "./light";
import { makeup } from "./makeup";
import { mixer } from "./mixer";
import { noise } from "./noise";
import { pixelSort } from "./pixel-sort";
import { presence } from "./presence";
import { recolor } from "./recolor";
import { relight } from "./relight";
import { saturation } from "./saturation";
import { sharpen } from "./sharpen";
import { skin } from "./skin";
import { vignette } from "./vignette";
import { wheels } from "./wheels";
import { whiten } from "./whiten";
import { wig } from "./wig";

export {
  aiFill,
  backdrop,
  body,
  channels,
  color,
  colorTone,
  crop,
  curve,
  face,
  grain,
  lens,
  light,
  makeup,
  mixer,
  noise,
  pixelSort,
  presence,
  recolor,
  relight,
  saturation,
  sharpen,
  skin,
  vignette,
  wheels,
  whiten,
  wig,
};
export { cropValues, frameCrop, SmallestCrop } from "./crop";
export type { CropParams } from "./crop";
export {
  curveAt,
  CurveChannels,
  CurveKnots,
  toneCurveAt,
  toneCurveOf,
} from "./curve";
export { levelCurveOf } from "./level-curve";

/** In the order they run: the frame and the lens first. Whole-image passes follow the color plugins. */
export const builtinPlugins: readonly RenderPlugin[] = [
  crop,
  lens,
  face,
  body,
  aiFill,
  light,
  wheels,
  channels,
  curve,
  color,
  mixer,
  saturation,
  colorTone,
  vignette,
  whiten,
  recolor,
  makeup,
  skin,
  wig,
  noise,
  presence,
  sharpen,
  pixelSort,
  backdrop,
  relight,
  grain,
];
