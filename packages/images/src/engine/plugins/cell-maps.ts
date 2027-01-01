import type { Size } from "../passes/framing";
import tgpu, { d, std } from "typegpu";
import { luma } from "../color-math";

/**
 * Small maps of a photo, in cells, that tell what is larger than its texture.
 * Retouching skin and fabric both go by them: cells for what is as large as a
 * blotch or a crease, and wide cells for the tone around it.
 */

/** Cells of the map along the longest side of the photo, at the middle size. */
const MapSide = 750;
/** Pixels looked at in a cell, along each side. */
const Samples = 4;
/** Cells of the map in one of the wide map, along each side. */
export const Wide = 4;

/** What of a color is not its brightness. */
export const tintOf = (color: d.v3f): d.v3f => {
  "use gpu";
  return color.sub(luma(color));
};

/** What a cell keeps: its color, and the square of its brightness. */
export const cellOf = (color: d.v3f): d.v4f => {
  "use gpu";
  const seen = std.saturate(color);
  const bright = luma(seen);
  return d.vec4f(seen, bright * bright);
};

export const MapSettings = d.struct({
  strength: d.vec4f,
  /** Pixels of the drawing in a cell. */
  cell: d.f32,
  /** Where the first cell starts, at or before the first pixel. */
  first: d.vec2f,
});

/** What is drawn, and how large the cells are. */
export const sourceLayout = tgpu.bindGroupLayout({
  settings: { uniform: MapSettings },
  source: { texture: d.texture2d(d.f32) },
});
/** The map that another is made from. */
export const mapLayout = tgpu.bindGroupLayout({
  map: { texture: d.texture2d(d.f32) },
});
export const pixelIn = { position: d.builtin.position };

export const shrink = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const cell = sourceLayout.$.settings.cell;
  const start = std
    .floor(position.xy)
    .mul(cell)
    .add(sourceLayout.$.settings.first);
  const last = d.vec2f(std.textureDimensions(sourceLayout.$.source)).sub(1);
  let sum = d.vec4f(0);
  for (let y = 0; y < Samples; y++) {
    for (let x = 0; x < Samples; x++) {
      const at = start.add(
        d.vec2f(d.f32(x) + 0.5, d.f32(y) + 0.5).mul(cell / Samples),
      );
      const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
      sum = sum.add(
        cellOf(std.textureLoad(sourceLayout.$.source, pixel, 0).xyz),
      );
    }
  }
  return sum.div(Samples * Samples);
});

/** A cell of the map. Beyond the edges it is that of the edge. */
export const mapAt = (x: number, y: number): d.v4f => {
  "use gpu";
  const last = d.vec2i(std.textureDimensions(mapLayout.$.map)).sub(1);
  const inside = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
  return std.textureLoad(mapLayout.$.map, inside, 0);
};

export const widen = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const first = d.vec2i(position.xy).mul(Wide);
  let sum = d.vec4f(0);
  for (let y = 0; y < Wide; y++) {
    for (let x = 0; x < Wide; x++) {
      sum = sum.add(mapAt(first.x + x, first.y + y));
    }
  }
  return sum.div(Wide * Wide);
});

/** Pixels in a cell. By the photo, so that a crop or an export looks alike. */
export const cellSide = (photo: Size, size: number) =>
  Math.max(
    1,
    (Math.max(photo.width, photo.height) / MapSide) * 4 ** (2 * size - 1),
  );
