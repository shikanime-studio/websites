import type { ColorPlugin, RenderPlugin } from "../engine/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { shaderValues } from "../engine/plugin";

/** Runs color plugins on single colors, as the shader would. */

const level = fc.double({ min: 0, max: 1, noNaN: true });
/** Any color a photo can have. */
export const anyColor = fc.tuple(level, level, level);
export const anyLevel = level;

/** What a color plugin makes of a color; what is not set has its default. */
export function applyPlugin(
  plugin: RenderPlugin,
  params: Readonly<Record<string, number>>,
  color: readonly [number, number, number],
): [number, number, number] {
  const colored = plugin as ColorPlugin;
  const { apply, id } = colored;
  const at = {
    uv: d.vec2f(0.5),
    inFrame: d.vec2f(0.5),
    size: d.vec2f(300, 200),
  };
  const values = shaderValues(colored, { [id]: params });
  return [...apply(d.vec3f(...color), values, at)] as [number, number, number];
}
