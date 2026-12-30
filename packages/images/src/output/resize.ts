import type { Size } from "../engine/passes/framing";
import { Schema } from "effect";

/** How large a photo leaves the editor. */

export const ResizeSchema = Schema.Struct({
  by: Schema.Literals(["long", "short", "megapixels", "percent"]),
  /** In pixels for a side, or in what it is called. */
  to: Schema.Finite,
});
export type Resize = typeof ResizeSchema.Type;
export type ResizeBy = Resize["by"];

export const FullSize: Resize = { by: "percent", to: 100 };

/** How long the longest side becomes. It is never longer than it was. */
export function longEdgeOf(
  { width, height }: Size,
  { by, to }: Resize,
): number {
  const [long, short] = [Math.max(width, height), Math.min(width, height)];
  const scales = {
    long: to / long,
    short: to / short,
    megapixels: Math.sqrt((to * 1e6) / (width * height)),
    percent: to / 100,
  };
  return long * Math.min(1, scales[by]);
}
