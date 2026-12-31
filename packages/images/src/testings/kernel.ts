import type { KernelPlugin } from "../engine/kernel-plugin";
import type { Params } from "../engine/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { anyColor } from "./plugin";

/** Runs kernels on small pictures, as the shader would. */

export type Color = readonly [number, number, number];

/** Wide enough for a pixel in the middle to be far from every edge. */
export const PictureSide = 11;
const Middle = (PictureSide - 1) / 2;

export const anyPicture = fc.array(anyColor, {
  minLength: PictureSide ** 2,
  maxLength: PictureSide ** 2,
});

/** What a kernel makes of the pixel in the middle. */
export function applyKernel(
  createKernel: KernelPlugin<Params>["createKernel"],
  picture: readonly Color[],
  settings: readonly [number, number, number],
): Color {
  const kernel = createKernel((x, y) =>
    d.vec3f(...picture[y * PictureSide + x]!),
  );
  const result = kernel(Middle, Middle, d.vec4f(...settings, 0));
  return [...result] as unknown as Color;
}

export const middleOf = (picture: readonly Color[]): Color =>
  picture[Middle * PictureSide + Middle]!;
