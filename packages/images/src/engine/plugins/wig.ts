import type { ParamValues } from "../plugin";
import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/**
 * Makes a wig look like hair: takes the plastic shine off it, and the loose
 * strands that stand out against what is behind them.
 *
 * It knows nothing about hair. A mask of people says where that is, for the
 * shine, and that strands may also be in front of the backdrop.
 */

/** Places looked at around each pixel, for each thing that is looked up. */
const Taps = 48;
/** From one to the next, so that they lie evenly: the golden angle. */
const TapTurn = 2.399963;
/** How much brighter or darker a place is that is hardly of the same hair. */
const SameHair = 0.25;
/** What is brighter by less than this is no shine. */
const LeastShine = 0.03;
/** How far shine is brighter where half of it goes. */
const HalfShine = 0.06;
/**
 * Most of the places around a strand are what is behind it. So their average is
 * made again of what is about like the last one, first loosely, then closely.
 */
const Rounds = [0.35, 0.15, 0.08] as const;
/** From how much of one color around a place it is sure what is behind it. */
const Calm = [0.55, 0.75] as const;
/** How far a strand is from what is behind it, at the least and surely. */
const Loose = [0.04, 0.1] as const;

/** The furthest that sliders let it look, by the longest side of the photo. */
const MostAround = 0.06;

/** Where to look around a place, within a circle of 1. */
export const tapWithin = (index: number): d.v2f => {
  "use gpu";
  const far = std.sqrt((d.f32(index) + 0.5) / Taps);
  const turn = d.f32(index) * TapTurn;
  return d.vec2f(std.cos(turn), std.sin(turn)).mul(far);
};

/** How much a place says about how the hair around a color looks without shine. */
export const dullness = (own: number, light: number): number => {
  "use gpu";
  const dark = 1.05 - std.saturate(light);
  const away = (light - own) / SameHair;
  return dark * dark * std.exp(-0.5 * away * away) + 0.00001;
};

/**
 * A color without its shine, given the hair around it. The more shine there is,
 * the more of it goes, and with `tint` the hair's own color comes back.
 */
export const withoutShine = (
  color: d.v3f,
  hair: d.v3f,
  amount: number,
  tint: number,
): d.v3f => {
  "use gpu";
  const own = luma(color);
  const usual = std.max(luma(hair), 0.02);
  const shine = std.max(own - usual - LeastShine, 0);
  const left = own - shine * (shine / (shine + HalfShine));
  const dull = color.mul(left / std.max(own, 0.00001));
  // Black has no color to give, and is taken for a gray as dark as that.
  const tinted = hair.add(usual - luma(hair)).mul(left / usual);
  const wanted = std.mix(dull, tinted, tint * std.smoothstep(0, 0.2, shine));
  return std.mix(color, wanted, amount);
};

/** How much a color counts that is so far from the last average. */
export const likeBehind = (away: number, alike: number): number => {
  "use gpu";
  return std.exp((-away * away) / (2 * alike * alike));
};

/** A color without the strand in it. `share` of what is around is `behind`. */
export const withoutStrand = (
  color: d.v3f,
  behind: d.v3f,
  share: number,
  amount: number,
): d.v3f => {
  "use gpu";
  const isCalm = std.smoothstep(Calm[0], Calm[1], share);
  const away = std.length(color.sub(behind));
  const isStrand = std.smoothstep(Loose[0], Loose[1], away);
  return std.mix(color, behind, isCalm * isStrand * amount);
};

const Settings = d.struct({
  shine: d.f32,
  tint: d.f32,
  strands: d.f32,
  /** How far to look for each, in pixels of the drawing. */
  shineAround: d.f32,
  strandAround: d.f32,
});

const layout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  source: { texture: d.texture2d(d.f32) },
});

/** The color at a place. Beyond the edges it is that of the edge. */
const colorAt = (at: d.v2f): d.v3f => {
  "use gpu";
  const last = d.vec2f(std.textureDimensions(layout.$.source)).sub(1);
  const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
  return std.textureLoad(layout.$.source, pixel, 0).xyz;
};

/** What the hair around a place looks like without shine. */
const hairAround = (at: d.v2f, color: d.v3f): d.v3f => {
  "use gpu";
  const own = luma(color);
  let sum = d.vec4f(0);
  for (let i = 0; i < Taps; i++) {
    const place = at.add(tapWithin(i).mul(layout.$.settings.shineAround));
    const other = colorAt(place);
    const weight = dullness(own, luma(other));
    sum = sum.add(d.vec4f(other.mul(weight), weight));
  }
  return sum.xyz.div(sum.w);
};

/** What most of the places around are like, and how many of them are. */
const mostAround = (at: d.v2f): d.v4f => {
  "use gpu";
  const reach = layout.$.settings.strandAround;
  let mean = d.vec3f(0);
  for (let i = 0; i < Taps; i++) {
    mean = mean.add(colorAt(at.add(tapWithin(i).mul(reach))).div(Taps));
  }
  let share = d.f32(0);
  for (const alike of tgpu.unroll(Rounds)) {
    let sum = d.vec4f(0);
    for (let i = 0; i < Taps; i++) {
      const other = colorAt(at.add(tapWithin(i).mul(reach)));
      const weight = likeBehind(std.length(other.sub(mean)), alike);
      sum = sum.add(d.vec4f(other.mul(weight), weight));
    }
    mean = sum.xyz.div(std.max(sum.w, 0.00001));
    share = sum.w / Taps;
  }
  return d.vec4f(mean, share);
};

export const tidy = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const settings = layout.$.settings;
  const at = position.xy;
  const texel = std.textureLoad(layout.$.source, d.vec2u(at), 0);
  let color = d.vec3f(texel.xyz);
  if (settings.strands > 0) {
    const most = mostAround(at);
    color = withoutStrand(color, most.xyz, most.w, settings.strands);
  }
  if (settings.shine > 0) {
    const hair = hairAround(at, color);
    color = withoutShine(color, hair, settings.shine, settings.tint);
  }
  return d.vec4f(color, texel.w);
});

const Unit = { min: 0, max: 1, step: 0.01 } as const;
const params = {
  strands: { label: "Fewer loose strands", default: 0, ...Unit },
  strandSize: { label: "Strand thickness", default: 0.3, ...Unit },
  shine: { label: "Less wig shine", default: 0, ...Unit },
  shineSize: { label: "Shine width", default: 0.6, ...Unit },
  tint: { label: "Color in the shine", default: 0.6, ...Unit },
} as const;

/** How far to look, by the longest side of the photo. */
export const aroundOf = (
  size: Pick<ParamValues<typeof params>, "strandSize" | "shineSize">,
) => ({
  strands: 0.004 + 0.036 * size.strandSize ** 2,
  shine: 0.006 + (MostAround - 0.006) * size.shineSize ** 2,
});

export const wig = definePassPlugin({
  id: "wig",
  label: "Wig",
  icon: "wand-sparkles",
  looksAlike: true,
  stage: "detail",
  hint: "Meant for a mask of people, with hair. For loose strands, add the backdrop to it.",
  params,
  reach: ({ photo }) => {
    const side = Math.max(photo.width, photo.height);
    const reach = Math.ceil(side * MostAround) + 1;
    return { width: reach, height: reach };
  },
  create: (root) => {
    const pipeline = root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment: tidy,
      targets: { format: WorkingFormat },
    });
    const settings = root.createBuffer(Settings).$usage("uniform");
    return ({ input, output, photo, params }) => {
      const side = Math.max(photo.width, photo.height);
      const around = aroundOf(params);
      settings.write({
        ...{ shine: params.shine, tint: params.tint, strands: params.strands },
        shineAround: side * around.shine,
        strandAround: side * around.strands,
      });
      const group = root.createBindGroup(layout, {
        settings,
        source: input.createView(d.texture2d(d.f32)),
      });
      pipeline.with(group).withColorAttachment({ view: output }).draw(3);
    };
  },
});
