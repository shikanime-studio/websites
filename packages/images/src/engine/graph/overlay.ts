import type { Point } from "../plugin";
import { Schema } from "effect";
import { d, std } from "typegpu";
import { FillSchema } from "../fill/cells";
import { ModuleSettingsSchema } from "../module-settings";
import {
  ColorRangeSchema,
  RangeSchema,
  rangeWeightAt,
  toShaderRange,
} from "../passes/color-range";
import { PeoplePartSchema } from "./people";

const shape = { softness: Schema.Finite, inverted: Schema.Boolean };

/** One movement of the brush. */
export const StrokeSchema = Schema.Struct({
  erase: Schema.Boolean,
  /** Radius, as a fraction of the image height. */
  size: Schema.Finite,
  softness: Schema.Finite,
  /** Where it went: x and y in turns, as fractions of the image. */
  points: Schema.Array(Schema.Finite),
});
export type Stroke = typeof StrokeSchema.Type;

/** Where an overlay applies. Positions are fractions of the image. */
export const MaskSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("all") }),
  Schema.Struct({
    kind: Schema.Literal("linear"),
    /** Degrees; at 0 the overlay covers the top and fades downwards. */
    angle: Schema.Finite,
    position: Schema.Finite,
    ...shape,
  }),
  Schema.Struct({
    kind: Schema.Literal("radial"),
    x: Schema.Finite,
    y: Schema.Finite,
    /** Radius, as a fraction of the image height. */
    size: Schema.Finite,
    /** How many times as wide as high it is. Without it, a circle. */
    stretch: Schema.optionalKey(
      Schema.Finite.check(Schema.isBetween({ minimum: 0.1, maximum: 10 })),
    ),
    /** Degrees that it is turned by, clockwise. */
    angle: Schema.optionalKey(Schema.Finite),
    ...shape,
  }),
  Schema.Struct({
    kind: Schema.Literal("brush"),
    strokes: Schema.Array(StrokeSchema),
    inverted: Schema.Boolean,
  }),
  /** What the photo shows there. Until that is found, it covers nothing. */
  Schema.Struct({
    kind: Schema.Literal("people"),
    /** One of them by number, from the left, or `null` for all. */
    person: Schema.NullOr(
      Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 254 })),
    ),
    parts: Schema.Array(PeoplePartSchema),
    inverted: Schema.Boolean,
  }),
]);
export type Mask = typeof MaskSchema.Type;
export type PeopleMask = Extract<Mask, { kind: "people" }>;

/** A blemish, and the clean place that covers it. */
export const SpotSchema = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  fromX: Schema.Finite,
  fromY: Schema.Finite,
  /**
   * Where the stroke that painted it went from there: x and y in turns, as seen
   * from the first place. A spot without one is round.
   */
  path: Schema.optionalKey(Schema.Array(Schema.Finite)),
  /** Radius, as a fraction of the image height. */
  size: Schema.Finite,
  /** Copy the place as it is, instead of matching what is around the spot. */
  clone: Schema.Boolean,
  /** An object that was removed, covered with many places instead of one. */
  fill: Schema.optionalKey(FillSchema),
});
export type Spot = typeof SpotSchema.Type;

/**
 * One stroke that bends the photo: it pushes what is under it along, or makes it
 * larger or smaller.
 */
export const ReshapeStrokeSchema = Schema.Struct({
  kind: Schema.Literals(["push", "grow", "shrink"]),
  /** Radius, as a fraction of the image height. */
  size: Schema.Finite.check(Schema.isBetween({ minimum: 0.005, maximum: 2 })),
  /** At 1, what is pushed keeps up with the stroke. */
  strength: Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 })),
  /**
   * Where it went: x and y in turns, as fractions of the image, as it is bent by
   * the strokes before this one.
   */
  points: Schema.Array(
    Schema.Finite.check(Schema.isBetween({ minimum: -1, maximum: 2 })),
  ),
});
export type ReshapeStroke = typeof ReshapeStrokeSchema.Type;

/** Names a picture by what is in it: the start of its SHA-256, in hexadecimal. */
export const PictureIdSchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-f]{32}$/),
);

/** One layer of edits: which modules, how much of the result, and where. */
export const OverlaySchema = Schema.Struct({
  modules: ModuleSettingsSchema,
  mask: MaskSchema,
  /** Of what the mask covers, only the colors it is given that are in this. */
  range: Schema.optionalKey(ColorRangeSchema),
  opacity: Schema.Finite,
  /** Healed in the photo itself, whatever the mask and the opacity. */
  spots: Schema.optionalKey(Schema.Array(SpotSchema)),
  /** Bends the photo itself, whatever the mask and the opacity. */
  reshape: Schema.optionalKey(Schema.Array(ReshapeStrokeSchema)),
  /** Another picture, for modules that draw with one. Who draws has it. */
  picture: Schema.optionalKey(PictureIdSchema),
});
export type Overlay = typeof OverlaySchema.Type;

export const MaskKind = {
  ...{ all: 0, linear: 1, radial: 2, brush: 3 },
  people: 4,
} as const;

/** A mask and an opacity, as the shader reads them. */
export const CoverageSchema = d.struct({
  kind: d.u32,
  inverted: d.u32,
  opacity: d.f32,
  softness: d.f32,
  /** Linear: the direction it fades in. Radial: its center. */
  anchor: d.vec2f,
  /** Linear: the position along that direction. Radial: the radius. */
  extent: d.f32,
  /** Radial: what takes a way from the center to one in a circle. */
  across: d.vec2f,
  down: d.vec2f,
  /** Brush and people: the layer of the masks it is drawn on. */
  layer: d.u32,
  range: RangeSchema,
});
export type Coverage = d.Infer<typeof CoverageSchema>;

/** With `null` for a layer, there is nothing yet to go by: it covers nothing. */
export function toCoverage(
  { mask, opacity: wanted, range }: Overlay,
  layer: number | null = 0,
): Coverage {
  const opacity = layer === null ? 0 : wanted;
  const base = {
    ...{ kind: MaskKind[mask.kind], opacity, layer: layer ?? 0 },
    range: toShaderRange(range),
    ...{ across: d.vec2f(), down: d.vec2f() },
  };
  if (mask.kind !== "linear" && mask.kind !== "radial") {
    const inverted = Number(mask.kind !== "all" && mask.inverted);
    return { ...base, inverted, softness: 0, anchor: d.vec2f(), extent: 0 };
  }
  const shape = {
    ...base,
    inverted: Number(mask.inverted),
    softness: mask.softness,
  };
  const radians = ((mask.angle ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  if (mask.kind === "radial") {
    const { x, y, size, stretch = 1 } = mask;
    return {
      ...{ ...shape, anchor: d.vec2f(x, y), extent: size },
      across: d.vec2f(cos / stretch, sin / stretch),
      down: d.vec2f(-sin, cos),
    };
  }
  const anchor = d.vec2f(-sin, cos);
  return { ...shape, anchor, extent: mask.position };
}

/**
 * How much of an overlay shows at a point of the photo. `painted` is how much
 * the mask covers there, for one that is painted or found, and `color` is what the
 * overlay is given to change.
 */
export const coverageAt = (
  coverage: Coverage,
  at: Pick<Point, "uv" | "size">,
  painted: number,
  color: d.v3f,
): number => {
  "use gpu";
  const softness = std.max(coverage.softness, 0.0001);
  let amount = d.f32(1);
  if (coverage.kind === MaskKind.linear) {
    const along = std.dot(at.uv.sub(0.5), coverage.anchor) + 0.5;
    const edge = (along - coverage.extent) / softness;
    amount = 1 - std.smoothstep(-0.5, 0.5, edge);
  } else if (coverage.kind === MaskKind.radial) {
    // Measured in image heights, so the mask keeps its shape in any frame
    const aspect = d.vec2f(at.size.x / at.size.y, 1);
    const from = at.uv.sub(coverage.anchor).mul(aspect);
    const away = std.length(
      d.vec2f(std.dot(from, coverage.across), std.dot(from, coverage.down)),
    );
    const radius = std.max(coverage.extent, 0.0001);
    amount = 1 - std.smoothstep(1 - softness, 1, away / radius);
  } else if (coverage.kind >= MaskKind.brush) {
    amount = painted;
  }
  if (coverage.inverted === 1) {
    amount = 1 - amount;
  }
  return amount * rangeWeightAt(coverage.range, color) * coverage.opacity;
};
