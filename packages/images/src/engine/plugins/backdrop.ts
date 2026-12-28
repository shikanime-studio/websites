import type { TgpuBindGroup, TgpuRoot, TgpuTextureView } from "typegpu";
import type { Size } from "../passes/framing";
import type { ParamValues, WorkingTexture } from "../plugin";
import tgpu, { common, d, std } from "typegpu";
import { hueColor, luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/**
 * Puts another backdrop behind people: a color with light on it, as a roll of
 * paper has in a studio, or the one that is there, out of focus.
 *
 * At the edge of hair a pixel is a blend of a person and the old backdrop. To
 * lay the new one over it would leave a rim in the old color. So the color of
 * the old one is looked up around there and taken out of the blend first.
 */

/** How far around the old color is taken from, by the side of the photo. */
const NearSpread = 0.006;
/** The same for the strongest blur. */
const MostBlur = 0.04;
/** The same for what a thing in front of the backdrop stands out from. */
const FarSpread = 0.08;
/**
 * A thing in front would be in the average that it has to stand out from. So the
 * average is made again, of what is about like the last one: first as loosely as
 * this, then as closely. That ends at what most of the place looks like.
 */
const Rounds = [0.3, 0.15] as const;
/** As good as any color at all. */
const Any = 1000;
/** How far a color is from that around at most, and is still the backdrop. */
const Alike = 0.08;
/** And from where on it is something else. */
const Unlike = 0.25;
/** Cells of a map in the distance that it blurs by. */
const Cells = 3;
/** Cells on each side that count: beyond them, next to nothing does. */
const Reach = 8;
/** Pixels looked at in a cell, along each side. */
const Samples = 4;
/** How much blur shows in full. Below it, it comes in slowly. */
const FullBlur = 0.1;

/** Where a light on the backdrop is, and how far it reaches, in heights. */
const LightAcross = 0.5;
const LightDown = 0.45;
const LightReach = 0.55;

/** What the sliders say about a new backdrop. */
export const Paper = d.struct({
  color: d.vec3f,
  glow: d.f32,
  slope: d.f32,
});

/** The color that a hue, a richness and a brightness stand for. */
export const paperColor = (
  hue: number,
  richness: number,
  light: number,
): d.v3f => {
  "use gpu";
  const tint = std.mix(d.vec3f(1), hueColor(hue), richness);
  // As bright as asked for. What no screen can show of that turns paler.
  const even = tint.mul(light / luma(tint));
  const top = std.max(even.x, even.y, even.z);
  const over = std.saturate((top - 1) / std.max(top - light, 0.0001));
  return std.mix(even, d.vec3f(light), over);
};

/** The new backdrop at a place in the frame, which is `aspect` wide. */
export const paperAt = (
  paper: d.Infer<typeof Paper>,
  inFrame: d.v2f,
  aspect: number,
): d.v3f => {
  "use gpu";
  const from = inFrame
    .sub(d.vec2f(LightAcross, LightDown))
    .mul(d.vec2f(aspect, 1));
  const lit = std.exp(-std.dot(from, from) / (2 * LightReach * LightReach));
  // Brighter around the light, and as much darker away from it.
  const glow = 1 + paper.glow * (lit - 0.5);
  const slope = 1 - paper.slope * (inFrame.y - 0.5);
  return std.saturate(paper.color.mul(glow * slope));
};

/** How much of a color stands out from that of the backdrop around it. */
export const standsOut = (color: d.v3f, around: d.v3f): number => {
  "use gpu";
  return std.smoothstep(Alike, Unlike, std.length(color.sub(around)));
};

/**
 * A pixel so that, once laid over the picture through the mask, it has the new
 * backdrop in place of the old one. `share` is how much of it is backdrop, which
 * is at most the `mask`.
 */
export const replaceBehind = (
  color: d.v3f,
  mask: number,
  share: number,
  old: d.v3f,
  now: d.v3f,
): d.v3f => {
  "use gpu";
  const rest = std.max(1 - share, 0.001);
  // What the person alone would look like there.
  const person = std.clamp(
    color.add(color.sub(old).mul(share / rest)),
    d.vec3f(0),
    std.max(color, d.vec3f(1)),
  );
  const wanted = person.mul(rest).add(now.mul(1 - rest));
  // The mask lets through only its share of the change.
  return color.add(wanted.sub(color).div(std.max(mask, 0.001)));
};

const Settings = d.struct({
  paper: Paper,
  /** How much of the new backdrop is the paper, and not the old one. */
  fill: d.f32,
  /** How much of what stands out from the backdrop stays. */
  keep: d.f32,
  /** How much of all this shows. */
  amount: d.f32,
  /** Where the drawing starts in the frame, and the size of all of that. */
  origin: d.vec2f,
  frame: d.vec2f,
});
const MapSettings = d.struct({
  /** Pixels of the drawing in a cell. */
  cell: d.f32,
  /** Where the first cell starts, at or before the first pixel. */
  first: d.vec2f,
  /** Cells along each side. */
  size: d.vec2f,
  /** How far a color is from the one of the map before that counts as like it. */
  alike: d.f32,
});

const sourceLayout = tgpu.bindGroupLayout({
  source: { texture: d.texture2d(d.f32) },
  mask: { texture: d.texture2d(d.f32) },
});
const gatherLayout = tgpu.bindGroupLayout({
  map: { uniform: MapSettings },
  before: { texture: d.texture2d(d.f32) },
});
const spreadLayout = tgpu.bindGroupLayout({
  step: { uniform: d.vec2i },
  cells: { texture: d.texture2d(d.f32) },
});
const finishLayout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  near: { texture: d.texture2d(d.f32) },
  nearMap: { uniform: MapSettings },
  wide: { texture: d.texture2d(d.f32) },
  wideMap: { uniform: MapSettings },
  far: { texture: d.texture2d(d.f32) },
  farMap: { uniform: MapSettings },
  linear: { sampler: "filtering" },
});
/** Where in a map a pixel is. */
const placeIn = (map: d.Infer<typeof MapSettings>, pixel: d.v2f): d.v2f => {
  "use gpu";
  return pixel.sub(map.first).div(map.cell).div(map.size);
};

const pixelIn = { position: d.builtin.position };

/** How much a color counts that is so far from what was there before. */
export const likeness = (
  color: d.v3f,
  before: d.v3f,
  alike: number,
): number => {
  "use gpu";
  const away = color.sub(before);
  return std.exp(-std.dot(away, away) / (2 * alike * alike));
};

/** The colors of the backdrop in a cell, times how much of it there is. */
export const gather = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const map = gatherLayout.$.map;
  const start = std.floor(position.xy).mul(map.cell).add(map.first);
  const last = d.vec2f(std.textureDimensions(sourceLayout.$.source)).sub(1);
  const lastCell = std.textureDimensions(gatherLayout.$.before).sub(1);
  const cell = std.min(d.vec2u(position.xy), lastCell);
  const gathered = std.textureLoad(gatherLayout.$.before, cell, 0);
  const before = gathered.xyz.div(std.max(gathered.w, 0.0001));
  let sum = d.vec4f(0);
  for (let y = 0; y < Samples; y++) {
    for (let x = 0; x < Samples; x++) {
      const at = start.add(
        d.vec2f(d.f32(x) + 0.5, d.f32(y) + 0.5).mul(map.cell / Samples),
      );
      const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
      const color = std.textureLoad(sourceLayout.$.source, pixel, 0).xyz;
      const share = std.textureLoad(sourceLayout.$.mask, pixel, 0).x;
      // What is only partly backdrop has the color of a person in it.
      const sure =
        std.smoothstep(0.6, 1, share) * likeness(color, before, map.alike);
      sum = sum.add(d.vec4f(color.mul(sure), sure));
    }
  }
  return sum.div(Samples * Samples);
});

export const spread = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  const last = d.vec2i(std.textureDimensions(spreadLayout.$.cells)).sub(1);
  let sum = d.vec4f(0);
  let total = d.f32(0);
  for (let i = -Reach; i <= Reach; i++) {
    const wanted = at.add(spreadLayout.$.step.mul(i));
    const cell = std.clamp(wanted, d.vec2i(0), last);
    const weight = std.exp(d.f32(-i * i) / (2 * Cells * Cells));
    const color = std.textureLoad(spreadLayout.$.cells, cell, 0);
    sum = sum.add(color.mul(weight));
    total += weight;
  }
  return sum.div(total);
});

/** The color that a map has, or `other` where there is no backdrop near. */
const colorIn = (gathered: d.v4f, other: d.v3f): d.v3f => {
  "use gpu";
  const color = gathered.xyz.div(std.max(gathered.w, 0.0001));
  return std.mix(other, color, std.smoothstep(0.0001, 0.001, gathered.w));
};

export const finish = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const settings = finishLayout.$.settings;
  const pixel = d.vec2u(position.xy);
  const texel = std.textureLoad(sourceLayout.$.source, pixel, 0);
  const mask = std.textureLoad(sourceLayout.$.mask, pixel, 0).x;
  const near = std.textureSampleLevel(
    finishLayout.$.near,
    finishLayout.$.linear,
    placeIn(finishLayout.$.nearMap, position.xy),
    0,
  );
  const wide = std.textureSampleLevel(
    finishLayout.$.wide,
    finishLayout.$.linear,
    placeIn(finishLayout.$.wideMap, position.xy),
    0,
  );
  const far = std.textureSampleLevel(
    finishLayout.$.far,
    finishLayout.$.linear,
    placeIn(finishLayout.$.farMap, position.xy),
    0,
  );
  const around = colorIn(far, texel.xyz);
  const kept = settings.keep * standsOut(texel.xyz, around);
  const inFrame = position.xy.add(settings.origin).div(settings.frame);
  const paper = paperAt(
    settings.paper,
    inFrame,
    settings.frame.x / settings.frame.y,
  );
  const beside = colorIn(near, texel.xyz);
  // What is kept is no backdrop, also where its color is beside another.
  const old = std.mix(
    beside,
    around,
    settings.keep * standsOut(beside, around),
  );
  const now = std.mix(colorIn(wide, old), paper, settings.fill);
  const color = replaceBehind(texel.xyz, mask, mask * (1 - kept), old, now);
  return d.vec4f(std.mix(texel.xyz, color, settings.amount), texel.w);
});

const params = {
  fill: { label: "New backdrop", default: 0, min: 0, max: 1, step: 0.01 },
  hue: { label: "Backdrop hue", default: 0.6, min: 0, max: 1, step: 0.01 },
  richness: {
    label: "Backdrop richness",
    ...{ default: 0.2, min: 0, max: 1, step: 0.01 },
  },
  brightness: {
    label: "Backdrop brightness",
    ...{ default: 0.6, min: 0, max: 1, step: 0.01 },
  },
  glow: { label: "Backdrop light", default: 0, min: 0, max: 1, step: 0.01 },
  slope: { label: "Darker below", default: 0, min: -1, max: 1, step: 0.01 },
  keep: {
    label: "Keep what stands out",
    ...{ default: 0, min: 0, max: 1, step: 0.01 },
  },
  blur: { label: "Backdrop blur", default: 0, min: 0, max: 1, step: 0.01 },
} as const;
type Values = ParamValues<typeof params>;

/** How much of it shows, whichever of the two is asked for. */
export const amountOf = ({ fill, blur }: Pick<Values, "fill" | "blur">) =>
  Math.min(1, Math.max(fill, blur / FullBlur));

/** Pixels in a cell of each map. */
const cellsOf = (photo: Size, { blur }: Pick<Values, "blur">) => {
  const side = Math.max(photo.width, photo.height);
  const cellOf = (spread: number) => Math.max(1, (side * spread) / Cells);
  return {
    near: cellOf(NearSpread),
    wide: cellOf(MostBlur * blur ** 2),
    far: cellOf(FarSpread),
  };
};

/** What of a drawing is drawn. */
interface Drawn extends Size {
  readonly origin: { readonly x: number; readonly y: number };
}

type MapSize = readonly [number, number];

type MapView = TgpuTextureView<d.WgslTexture2d<d.F32>>;

/** Only colors as like those of a map, which has the same cells. */
interface Like {
  readonly map: MapView;
  readonly alike: number;
}

/** A blurred map of the backdrop alone, which people do not run into. */
function createMap(root: TgpuRoot) {
  const pipelineOf = (fragment: typeof gather) =>
    root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment,
      targets: { format: WorkingFormat },
    });
  const newTextures = (size: MapSize) => {
    const newTexture = () =>
      root
        .createTexture({ size, format: WorkingFormat })
        .$usage("sampled", "render");
    return { cells: newTexture(), half: newTexture() };
  };
  const pipelines = { gather: pipelineOf(gather), spread: pipelineOf(spread) };
  const settings = root.createBuffer(MapSettings).$usage("uniform");
  const nothing = newTextures([1, 1]).cells;
  const [across, down] = [d.vec2i(1, 0), d.vec2i(0, 1)].map((step) =>
    root.createBuffer(d.vec2i, step).$usage("uniform"),
  );
  let size: MapSize = [1, 1];
  let textures = newTextures(size);
  const draw = (
    source: TgpuBindGroup<(typeof sourceLayout)["entries"]>,
    cell: number,
    { width, height, origin }: Drawn,
    like?: Like,
  ) => {
    // Cells stay where they are in the frame, whichever part is drawn.
    const [left, top] = [origin.x % cell, origin.y % cell];
    const wanted = [
      Math.ceil((left + width) / cell),
      Math.ceil((top + height) / cell),
    ] as const;
    if (wanted[0] !== size[0] || wanted[1] !== size[1]) {
      for (const texture of Object.values(textures)) texture.destroy();
      size = wanted;
      textures = newTextures(size);
    }
    const { cells, half } = textures;
    settings.write({
      cell,
      first: d.vec2f(-left, -top),
      size: d.vec2f(...size),
      alike: like?.alike ?? Any,
    });
    const group = root.createBindGroup(gatherLayout, {
      map: settings,
      before: like?.map ?? nothing.createView(d.texture2d(d.f32)),
    });
    pipelines.gather
      .with(source)
      .with(group)
      .withColorAttachment({ view: cells })
      .draw(3);
    for (const [step, from, to] of [
      [across!, cells, half],
      [down!, half, cells],
    ] as const) {
      const read = root.createBindGroup(spreadLayout, {
        step,
        cells: from.createView(d.texture2d(d.f32)),
      });
      pipelines.spread.with(read).withColorAttachment({ view: to }).draw(3);
    }
    return cells.createView(d.texture2d(d.f32));
  };
  return { settings, draw };
}

export const backdrop = definePassPlugin({
  id: "backdrop",
  label: "Backdrop",
  icon: "wallpaper",
  stage: "finish",
  hint: "Meant for a mask of people, with the backdrop.",
  controls: [
    {
      ...{ kind: "wheel", label: "Backdrop color" },
      ...{ hue: "hue", amount: "richness", level: "brightness" },
    },
  ],
  params,
  reach: ({ photo, params }) => {
    const { near, wide, far } = cellsOf(photo, params);
    const largest = Math.max(near, wide, params.keep > 0 ? far : 0);
    const reach = Math.ceil(largest * (Reach + 2));
    return { width: reach, height: reach };
  },
  create: (root) => {
    const [near, wide, far] = [0, 1, 2].map(() => createMap(root));
    const again = Rounds.map((alike) => ({ ...createMap(root), alike }));
    const settings = root.createBuffer(Settings).$usage("uniform");
    const linear = root.createSampler({
      magFilter: "linear",
      minFilter: "linear",
    });
    const pipeline = root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment: finish,
      targets: { format: WorkingFormat },
    });
    const viewOf = (texture: WorkingTexture) =>
      texture.createView(d.texture2d(d.f32));
    return ({ input, output, mask, frame, photo, origin, params, ...size }) => {
      const source = root.createBindGroup(sourceLayout, {
        source: viewOf(input),
        mask: viewOf(mask()),
      });
      const cells = cellsOf(photo, params);
      const drawn = { ...size, origin };
      const nearView = near!.draw(source, cells.near, drawn);
      // It is only looked at when something is to be kept.
      const farView =
        params.keep > 0
          ? again.reduce(
              (map, { draw, alike }) =>
                draw(source, cells.far, drawn, { map, alike }),
              far!.draw(source, cells.far, drawn),
            )
          : nearView;
      settings.write({
        paper: {
          color: paperColor(params.hue, params.richness, params.brightness),
          ...{ glow: params.glow, slope: params.slope },
        },
        ...{ fill: params.fill, keep: params.keep },
        amount: amountOf(params),
        origin: d.vec2f(origin.x, origin.y),
        frame: d.vec2f(frame.width, frame.height),
      });
      const group = root.createBindGroup(finishLayout, {
        ...{ settings, linear },
        near: nearView,
        nearMap: near!.settings,
        wide: wide!.draw(source, cells.wide, drawn),
        wideMap: wide!.settings,
        far: farView,
        farMap: params.keep > 0 ? again.at(-1)!.settings : near!.settings,
      });
      pipeline
        .with(source)
        .with(group)
        .withColorAttachment({ view: output })
        .draw(3);
    };
  },
});
