import type { RenderPlugin } from "../plugin";
import { aiFill } from "./ai-fill";
import { backdrop } from "./backdrop";
import { body } from "./body";
import { crop } from "./crop";
import { curve } from "./curve";
import { fabric } from "./fabric";
import { face } from "./face";
import { lens } from "./lens";
import {
  channels,
  color,
  colorTone,
  grain,
  light,
  noise,
  sharpen,
  vignette,
  wheels,
  whiten,
} from "./made";
import { makeup } from "./makeup";
import { mixer } from "./mixer";
import { pixelSort } from "./pixel-sort";
import { presence } from "./presence";
import { recolor } from "./recolor";
import { relight } from "./relight";
import { saturation } from "./saturation";
import { skin } from "./skin";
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
  fabric,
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
  fabric,
  wig,
  noise,
  presence,
  sharpen,
  pixelSort,
  backdrop,
  relight,
  grain,
];
