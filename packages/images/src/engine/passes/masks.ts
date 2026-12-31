import type { TgpuRoot } from "typegpu";
import type { Size } from "./framing";
import { d } from "typegpu";

/**
 * The masks of a stack of overlays: a texture that lies over the whole photo,
 * whatever part of it is drawn, with a layer for each.
 */

/** Pixels of a mask along its longest side, unless the photo is smaller. */
export const MaskSide = 4096;
export const MaskFormat = "r8unorm";

/** As many empty masks. A new texture is all zeros. */
export const createMasks = (
  root: TgpuRoot,
  { width, height }: Size,
  layers: number,
) =>
  root
    .createTexture({ size: [width, height, layers], format: MaskFormat })
    .$usage("sampled", "render");
export type Masks = ReturnType<typeof createMasks>;

/** One of them, to draw on. */
export const layerOf = (masks: Masks, layer: number) =>
  masks.createView("render", { baseArrayLayer: layer, arrayLayerCount: 1 });
export type MaskLayer = ReturnType<typeof layerOf>;

/** All of them, to read. */
export const allLayersOf = (masks: Masks) =>
  masks.createView(d.texture2dArray(d.f32));
