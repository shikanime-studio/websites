import type { Point } from "./plugin";
import { Schema } from "effect";
import { d, std } from "typegpu";
import { ModuleSettingsSchema } from "./plugin";

const shape = { softness: Schema.Finite, inverted: Schema.Boolean };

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
    ...shape,
  }),
]);
export type Mask = typeof MaskSchema.Type;

/** One layer of edits: which modules, how much of the result, and where. */
export const OverlaySchema = Schema.Struct({
  modules: ModuleSettingsSchema,
  mask: MaskSchema,
  opacity: Schema.Finite,
});
export type Overlay = typeof OverlaySchema.Type;

const MaskKind = { all: 0, linear: 1, radial: 2 } as const;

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
});
export type Coverage = d.Infer<typeof CoverageSchema>;

export function toCoverage({ mask, opacity }: Overlay): Coverage {
  const base = { kind: MaskKind[mask.kind], opacity };
  if (mask.kind === "all") {
    const anchor = d.vec2f();
    return { ...base, inverted: 0, softness: 0, anchor, extent: 0 };
  }
  const shape = {
    ...base,
    inverted: Number(mask.inverted),
    softness: mask.softness,
  };
  if (mask.kind === "radial") {
    return { ...shape, anchor: d.vec2f(mask.x, mask.y), extent: mask.size };
  }
  const radians = (mask.angle * Math.PI) / 180;
  const anchor = d.vec2f(-Math.sin(radians), Math.cos(radians));
  return { ...shape, anchor, extent: mask.position };
}

/** How much of an overlay shows at a point of the photo. */
export const coverageAt = (
  coverage: Coverage,
  at: Pick<Point, "uv" | "size">,
): number => {
  "use gpu";
  const softness = std.max(coverage.softness, 0.0001);
  let amount = d.f32(1);
  if (coverage.kind === MaskKind.linear) {
    const along = std.dot(at.uv.sub(0.5), coverage.anchor) + 0.5;
    const edge = (along - coverage.extent) / softness;
    amount = 1 - std.smoothstep(-0.5, 0.5, edge);
  } else if (coverage.kind === MaskKind.radial) {
    // Measured in image heights, so the mask is a circle in any frame
    const aspect = d.vec2f(at.size.x / at.size.y, 1);
    const away = std.length(at.uv.sub(coverage.anchor).mul(aspect));
    const radius = std.max(coverage.extent, 0.0001);
    amount = 1 - std.smoothstep(1 - softness, 1, away / radius);
  }
  if (coverage.inverted === 1) {
    amount = 1 - amount;
  }
  return amount * coverage.opacity;
};
