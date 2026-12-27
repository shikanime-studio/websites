import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/** Grains along the longest side of the photo, at the finest and the coarsest. */
const Finest = 2400;
const Coarsest = 300;
/** The most that a grain changes a mid gray. */
const Strongest = 0.4;

export const GrainSchema = d.struct({
  /** Where in the frame the drawing starts, in its pixels. */
  origin: d.vec2f,
  /** How wide a grain is, in pixels of the drawing. */
  width: d.f32,
  strength: d.f32,
  roughness: d.f32,
});

/** From 0 to 1, and always the same for a whole place. */
const randomAt = (place: d.v2f): number => {
  "use gpu";
  const mixed = std.fract(place.xyx.mul(0.1031));
  const stirred = mixed.add(std.dot(mixed, mixed.yzx.add(33.33)));
  return std.fract((stirred.x + stirred.y) * stirred.z);
};

/** Goes smoothly between the random values of whole places, from -1 to 1. */
const noiseAt = (at: d.v2f): number => {
  "use gpu";
  const corner = std.floor(at);
  const within = at.sub(corner);
  const near = within.mul(within).mul(d.vec2f(3).sub(within.mul(2)));
  const above = std.mix(
    randomAt(corner),
    randomAt(corner.add(d.vec2f(1, 0))),
    near.x,
  );
  const below = std.mix(
    randomAt(corner.add(d.vec2f(0, 1))),
    randomAt(corner.add(d.vec2f(1, 1))),
    near.x,
  );
  return std.mix(above, below, near.y) * 2 - 1;
};

/** The grain at a place, in grains, from -1 to 1. Rough grain is in clumps. */
export const grainAt = (at: d.v2f, roughness: number): number => {
  "use gpu";
  // The second layer lies askew, so that no rows show.
  const askew = d.vec2f(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8);
  const even = (noiseAt(at) + noiseAt(askew.add(71.3))) / 2;
  const clump = noiseAt(askew.mul(0.23).add(19.7)) * 0.5 + 0.5;
  return (even * std.mix(1, clump * 1.5, roughness)) / (1 + roughness * 0.5);
};

/** Film shows its grain in the midtones, and none in black or white. */
export const addGrain = (color: d.v3f, grain: number): d.v3f => {
  "use gpu";
  const bright = std.saturate(luma(color));
  return std.max(color.add(grain * 4 * bright * (1 - bright)), d.vec3f(0));
};

/** The sliders, as the shader needs them. `longest` is the side of the photo. */
export function grainOf(
  { amount, size }: { readonly amount: number; readonly size: number },
  longest: number,
): { width: number; strength: number } {
  const count = Finest * (Coarsest / Finest) ** size;
  const width = longest / count;
  // A pixel that holds many grains shows what they are together.
  return { width, strength: amount * Strongest * Math.min(1, width) };
}

const layout = tgpu.bindGroupLayout({
  grain: { uniform: GrainSchema },
  source: { texture: d.texture2d(d.f32) },
});

export const grainFragment = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const settings = layout.$.grain;
  const source = std.textureLoad(layout.$.source, d.vec2u(position.xy), 0);
  const at = position.xy.add(settings.origin).div(settings.width);
  const grain = grainAt(at, settings.roughness) * settings.strength;
  return d.vec4f(addGrain(source.xyz, grain), source.w);
});

/** The grain of film. It lies on the frame, and is as large at any zoom. */
export const grain = definePassPlugin({
  id: "grain",
  label: "Grain",
  icon: "grip",
  stage: "finish",
  params: {
    amount: { label: "Grain", default: 0, min: 0, max: 1, step: 0.01 },
    size: { label: "Grain size", default: 0.25, min: 0, max: 1, step: 0.01 },
    roughness: {
      label: "Grain roughness",
      ...{ default: 0.5, min: 0, max: 1, step: 0.01 },
    },
  },
  reach: () => ({ width: 0, height: 0 }),
  create: (root) => {
    const pipeline = root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment: grainFragment,
      targets: { format: WorkingFormat },
    });
    const settings = root.createBuffer(GrainSchema).$usage("uniform");
    return ({ input, output, photo, origin, params }) => {
      settings.write({
        ...grainOf(params, Math.max(photo.width, photo.height)),
        origin: d.vec2f(origin.x, origin.y),
        roughness: params.roughness,
      });
      const group = root.createBindGroup(layout, {
        grain: settings,
        source: input.createView(d.texture2d(d.f32)),
      });
      pipeline.with(group).withColorAttachment({ view: output }).draw(3);
    };
  },
});
