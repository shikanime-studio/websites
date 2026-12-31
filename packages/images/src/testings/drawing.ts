import type { Pixels } from "../engine/passes/deliver";
import type { Drawing } from "../output/drawing";
import { Stream } from "effect";
import { d } from "typegpu";
import { lookOf, toShaderLook } from "../engine/passes/deliver";

/** Colors as they are edited: red, green, blue and opacity of each pixel. */
export type EditedAt = (
  x: number,
  y: number,
) => readonly [number, number, number, number];

/** A drawing without a GPU, which runs the same code for each pixel. */
export const drawingOf = (
  width: number,
  height: number,
  colorAt: EditedAt,
  rowsEach = 3,
): Drawing => ({
  width,
  height,
  read(look, size = { width, height }) {
    const shader = toShaderLook(look);
    const isFraction = look.encoding === "linear";
    const strip = (top: number): Pixels => {
      const rows = Math.min(rowsEach, size.height - top);
      const values: number[] = [];
      for (let y = top; y < top + rows; y++) {
        for (let x = 0; x < size.width; x++) {
          const [r, g, b, opacity] = colorAt(
            Math.floor((x * width) / size.width),
            Math.floor((y * height) / size.height),
          );
          const color = lookOf(shader, d.vec3f(r, g, b));
          values.push(color.x, color.y, color.z, opacity);
        }
      }
      return isFraction
        ? Float32Array.from(values)
        : Uint16Array.from(values, (value) => Math.round(value * 0xffff));
    };
    const tops = Array.from(
      { length: Math.ceil(size.height / rowsEach) },
      (_, i) => i * rowsEach,
    );
    return Stream.map(Stream.fromIterable(tops), strip);
  },
});
