import type { Overlay } from "./overlay";
import type { FramePlugin, Point, RenderPlugin } from "./plugin";
import { d, std } from "typegpu";
import { isActive, paramValues, PointSchema } from "./plugin";

export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * Which part of the upright photo a frame shows, and how large that part is.
 * A place in the frame, from its middle, is taken to one in the photo by `x`
 * and `y`; the middle of the frame shows `center`.
 */
export interface Framing {
  readonly size: Size;
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  readonly center: readonly [number, number];
}

/** The whole photo, as it is. */
export const wholePhoto = (size: Size): Framing => ({
  size,
  x: [1, 0],
  y: [0, 1],
  center: [0.5, 0.5],
});

/** The photo has one frame: that of the lowest overlay that gives it one. */
export function framingOf(
  overlays: readonly Overlay[],
  plugins: readonly RenderPlugin[],
  photo: Size,
): Framing {
  const framers = plugins.filter(
    (plugin): plugin is FramePlugin => plugin.kind === "frame",
  );
  for (const { modules } of overlays) {
    const plugin = framers.find((framer) => isActive(framer, modules));
    if (plugin) return plugin.frame(photo, paramValues(plugin, modules));
  }
  return wholePhoto(photo);
}

/** Where in the frame a place of the photo is, also when that is outside. */
export function frameUvOf(
  { x, y, center }: Framing,
  [across, down]: readonly [number, number],
): readonly [number, number] {
  const [right, below] = [across - center[0], down - center[1]];
  const area = x[0] * y[1] - x[1] * y[0];
  return [
    (y[1] * right - x[1] * below) / area + 0.5,
    (x[0] * below - y[0] * right) / area + 0.5,
  ];
}

/** A framing as shaders read it, with the size the whole photo is drawn at. */
export const FramingSchema = d.struct({
  x: d.vec2f,
  y: d.vec2f,
  center: d.vec2f,
  photo: d.vec2f,
  /** Where what is drawn starts in the frame, and how much of it that is. */
  part: d.vec4f,
});

/** All of the frame. */
const Everything = { left: 0, top: 0, width: 1, height: 1 };

export const toShaderFraming = (
  { x, y, center, size }: Framing,
  photo: Size,
  drawnWidth: number,
  part = Everything,
): d.Infer<typeof FramingSchema> => {
  const scale = drawnWidth / size.width;
  return {
    x: d.vec2f(...x),
    y: d.vec2f(...y),
    center: d.vec2f(...center),
    photo: d.vec2f(photo.width, photo.height).mul(scale),
    part: d.vec4f(part.left, part.top, part.width, part.height),
  };
};

/** Where in the photo a place in the frame is. Masks stay on what they cover. */
export const placeIn = (
  framing: d.Infer<typeof FramingSchema>,
  uv: d.v2f,
): Point => {
  "use gpu";
  const from = uv.sub(0.5);
  const turned = d.vec2f(std.dot(framing.x, from), std.dot(framing.y, from));
  return PointSchema({
    uv: turned.add(framing.center),
    inFrame: framing.part.xy.add(uv.mul(framing.part.zw)),
    size: framing.photo,
  });
};
