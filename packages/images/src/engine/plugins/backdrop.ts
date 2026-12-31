import type { TgpuBindGroup, TgpuRoot, TgpuTextureView } from "typegpu";
import type { Rgb } from "../color-math";
import type { Size } from "../passes/framing";
import type { ParamValues, PassInput, Picture } from "../plugin";
import tgpu, { common, d, std } from "typegpu";
import { hueColor, luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";
import { hueTrack } from "../tracks";

/**
 * Puts another backdrop behind people: a color with light on it, as a roll of
 * paper has in a studio, a picture, or the one that is there, out of focus.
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

/** Places that a blurred picture is looked at in, for each pixel. */
const Taps = 32;
/** From one to the next, so that they lie evenly: the golden angle. */
const TapTurn = 2.399963;
/** The side of what each of them stands for, by the distance it blurs by. */
const TapSide = 0.6;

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

/** What of a picture is behind the frame, in fractions of it. */
export const Part = d.struct({ start: d.vec2f, span: d.vec2f });

/**
 * The largest part of a picture in the proportions of the frame, or one that
 * many times smaller, so that it always fills it. `across` and `down` say which.
 */
export const partBehind = (
  frame: Size,
  picture: Size,
  { size, across, down }: Pick<Values, "size" | "across" | "down">,
): d.Infer<typeof Part> => {
  const wider = picture.width / picture.height / (frame.width / frame.height);
  const width = Math.min(1, 1 / wider) / size;
  const height = Math.min(1, wider) / size;
  return {
    start: d.vec2f((1 - width) * across, (1 - height) * down),
    span: d.vec2f(width, height),
  };
};

/** Where to look for a blurred color, in distances that it blurs by. */
export const tapAt = (index: number): d.v2f => {
  "use gpu";
  const share = (d.f32(index) + 0.5) / Taps;
  const far = std.sqrt(-2 * std.log(1 - share));
  const turn = d.f32(index) * TapTurn;
  return d.vec2f(std.cos(turn), std.sin(turn)).mul(far);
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
  /** Whether there is a picture in place of the color. */
  hasPicture: d.u32,
  part: Part,
  /** The distance that it blurs by, in fractions of the picture. */
  blur: d.vec2f,
  /** How many times smaller a copy to look at. As powers of two. */
  smaller: d.f32,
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
  picture: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

/** The picture at a place in the frame, over the color where it is clear. */
const pictureAt = (inFrame: d.v2f, behind: d.v3f): d.v3f => {
  "use gpu";
  const settings = finishLayout.$.settings;
  const at = settings.part.start.add(inFrame.mul(settings.part.span));
  let taps = d.i32(1);
  if (settings.blur.x > 0) {
    taps = Taps;
  }
  let sum = d.vec4f(0);
  for (let i = 0; i < taps; i++) {
    const color = std.textureSampleLevel(
      finishLayout.$.picture,
      finishLayout.$.linear,
      at.add(tapAt(i).mul(settings.blur)),
      settings.smaller,
    );
    sum = sum.add(d.vec4f(color.xyz.mul(color.w), color.w));
  }
  const color = sum.div(d.f32(taps));
  return color.xyz.add(behind.mul(1 - color.w));
};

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
  let color = d.vec3f(settings.paper.color);
  if (settings.hasPicture === 1) {
    color = pictureAt(inFrame, color);
  }
  const paper = paperAt(
    Paper({ color, glow: settings.paper.glow, slope: settings.paper.slope }),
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
  const drawn = replaceBehind(texel.xyz, mask, mask * (1 - kept), old, now);
  return d.vec4f(std.mix(texel.xyz, drawn, settings.amount), texel.w);
});

const Unit = { min: 0, max: 1, step: 0.01 } as const;
const Shares = Array.from({ length: 9 }, (_, i) => i / 8);
/** Rounding can leave a white a hair above 1. */
const toRgb = (color: d.v3f): Rgb => {
  const { x, y, z } = std.saturate(color);
  return [x, y, z];
};

const params = {
  fill: { label: "New backdrop", default: 0, group: "Backdrop", ...Unit },
  hue: {
    ...{ label: "Backdrop hue", default: 0.6, group: "Backdrop", ...Unit },
    track: () => hueTrack(0, 1),
  },
  richness: {
    ...{ label: "Backdrop richness", default: 0.2, group: "Backdrop" },
    ...Unit,
    track: ({ hue = 0, brightness = 0.6 }: Record<string, number>) =>
      Shares.map((share) => toRgb(paperColor(hue, share, brightness))),
  },
  brightness: {
    ...{ label: "Backdrop brightness", default: 0.6, group: "Backdrop" },
    ...Unit,
    track: ({ hue = 0, richness = 0.2 }: Record<string, number>) =>
      Shares.map((share) => toRgb(paperColor(hue, richness, share))),
  },
  glow: { label: "Backdrop light", default: 0, group: "Backdrop", ...Unit },
  slope: {
    ...{ label: "Darker below", default: 0, group: "Backdrop" },
    ...{ min: -1, max: 1, step: 0.01 },
  },
  keep: {
    ...{ label: "Keep what stands out", default: 0, group: "Backdrop" },
    ...Unit,
  },
  blur: { label: "Backdrop blur", default: 0, group: "Backdrop", ...Unit },
  size: {
    ...{ label: "Photo size", default: 1, group: "Photo" },
    ...{ min: 1, max: 4, step: 0.01 },
  },
  across: { label: "Photo across", default: 0.5, group: "Photo", ...Unit },
  down: { label: "Photo down", default: 0.5, group: "Photo", ...Unit },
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

/** What the shader has to know of a picture, or of there being none. */
const settingsOf = (
  picture: Picture | null,
  { photo, frame }: { readonly photo: Size; readonly frame: Size },
  params: Values,
) => {
  const part = partBehind(frame, picture ?? frame, params);
  const side = Math.max(photo.width, photo.height);
  // As much as the old backdrop is blurred by, in pixels of the drawing.
  const far = side * MostBlur * params.blur ** 2;
  // Pixels of the picture for each of the drawing.
  const finer = ((picture ?? frame).width * part.span.x) / frame.width;
  return {
    ...{ part, hasPicture: Number(picture !== null) },
    blur: part.span.mul(d.vec2f(far / frame.width, far / frame.height)),
    smaller: Math.log2(Math.max(1, finer * Math.max(1, far * TapSide))),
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

/** The textures of a map, anew when it gets another size. */
function createCells(root: TgpuRoot) {
  const newTexture = (size: MapSize) =>
    root
      .createTexture({ size, format: WorkingFormat })
      .$usage("sampled", "render");
  const newTextures = (size: MapSize) => ({
    cells: newTexture(size),
    half: newTexture(size),
  });
  let size: MapSize = [1, 1];
  let textures = newTextures(size);
  return (wanted: MapSize) => {
    if (wanted[0] !== size[0] || wanted[1] !== size[1]) {
      for (const texture of Object.values(textures)) texture.destroy();
      size = wanted;
      textures = newTextures(size);
    }
    return textures;
  };
}
type MapTextures = ReturnType<ReturnType<typeof createCells>>;

const mapPipeline = (root: TgpuRoot, fragment: typeof gather | typeof spread) =>
  root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment,
    targets: { format: WorkingFormat },
  });

/** Blurs a map across and then down, by way of the other texture. */
function createSpreading(root: TgpuRoot) {
  const pipeline = mapPipeline(root, spread);
  const [across, down] = [d.vec2i(1, 0), d.vec2i(0, 1)].map((step) =>
    root.createBuffer(d.vec2i, step).$usage("uniform"),
  );
  return ({ cells, half }: MapTextures) => {
    for (const [step, from, to] of [
      [across!, cells, half],
      [down!, half, cells],
    ] as const) {
      const read = root.createBindGroup(spreadLayout, {
        step,
        cells: from.createView(d.texture2d(d.f32)),
      });
      pipeline.with(read).withColorAttachment({ view: to }).draw(3);
    }
  };
}

/** A blurred map of the backdrop alone, which people do not run into. */
function createMap(root: TgpuRoot) {
  const pipeline = mapPipeline(root, gather);
  const spreadOut = createSpreading(root);
  const texturesOf = createCells(root);
  const settings = root.createBuffer(MapSettings).$usage("uniform");
  const nothing = createCells(root)([1, 1]).cells;
  const draw = (
    source: TgpuBindGroup<(typeof sourceLayout)["entries"]>,
    cell: number,
    { width, height, origin }: Drawn,
    like?: Like,
  ) => {
    // Cells stay where they are in the frame, whichever part is drawn.
    const [left, top] = [origin.x % cell, origin.y % cell];
    const size = [
      Math.ceil((left + width) / cell),
      Math.ceil((top + height) / cell),
    ] as const;
    const textures = texturesOf(size);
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
    pipeline
      .with(source)
      .with(group)
      .withColorAttachment({ view: textures.cells })
      .draw(3);
    spreadOut(textures);
    return textures.cells.createView(d.texture2d(d.f32));
  };
  return { settings, draw };
}

/** The colors around a place: near, wide, and far where some is to be kept. */
function createMaps(root: TgpuRoot) {
  const [near, wide, far] = [0, 1, 2].map(() => createMap(root));
  const again = Rounds.map((alike) => ({ ...createMap(root), alike }));
  return (
    source: TgpuBindGroup<(typeof sourceLayout)["entries"]>,
    cells: ReturnType<typeof cellsOf>,
    drawn: Drawn,
    isKeeping: boolean,
  ) => {
    const nearView = near!.draw(source, cells.near, drawn);
    const farMap = () =>
      again.reduce(
        (map, { draw, alike }) =>
          draw(source, cells.far, drawn, { map, alike }),
        far!.draw(source, cells.far, drawn),
      );
    return {
      near: nearView,
      nearMap: near!.settings,
      // It is only looked at when something is to be kept.
      far: isKeeping ? farMap() : nearView,
      farMap: isKeeping ? again.at(-1)!.settings : near!.settings,
      wide: wide!.draw(source, cells.wide, drawn),
      wideMap: wide!.settings,
    };
  };
}

/** Lays the new backdrop behind people, with what the maps say of the old. */
function createFinish(root: TgpuRoot) {
  const settings = root.createBuffer(Settings).$usage("uniform");
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const none = root
    .createTexture({ size: [1, 1], format: WorkingFormat })
    .$usage("sampled", "render")
    .createView(d.texture2d(d.f32));
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: finish,
    targets: { format: WorkingFormat },
  });
  return (
    source: TgpuBindGroup<(typeof sourceLayout)["entries"]>,
    maps: ReturnType<ReturnType<typeof createMaps>>,
    pass: PassInput<typeof params>,
  ) => {
    const { picture, origin, params, frame, output } = pass;
    settings.write({
      paper: {
        color: paperColor(params.hue, params.richness, params.brightness),
        ...{ glow: params.glow, slope: params.slope },
      },
      ...settingsOf(picture, pass, params),
      ...{ fill: params.fill, keep: params.keep },
      amount: amountOf(params),
      origin: d.vec2f(origin.x, origin.y),
      frame: d.vec2f(frame.width, frame.height),
    });
    const group = root.createBindGroup(finishLayout, {
      ...{ settings, linear, picture: picture?.view ?? none },
      ...maps,
    });
    pipeline
      .with(source)
      .with(group)
      .withColorAttachment({ view: output })
      .draw(3);
  };
}

export const backdrop = definePassPlugin({
  id: "backdrop",
  label: "Backdrop",
  icon: "wallpaper",
  stage: "finish",
  hint: "Meant for a mask of people, with the backdrop.",
  controls: [
    {
      ...{ kind: "wheel", label: "Backdrop color", group: "Backdrop" },
      ...{ hue: "hue", amount: "richness", level: "brightness" },
    },
    {
      ...{ kind: "picture", label: "Backdrop photo" },
      ...{ group: "Photo", amount: "fill", cleared: ["glow", "slope"] },
    },
  ],
  params,
  looksAtMask: true,
  reach: ({ photo, params }) => {
    const { near, wide, far } = cellsOf(photo, params);
    const largest = Math.max(near, wide, params.keep > 0 ? far : 0);
    const reach = Math.ceil(largest * (Reach + 2));
    return { width: reach, height: reach };
  },
  create: (root) => {
    const mapsOf = createMaps(root);
    const drawFinish = createFinish(root);
    return (pass) => {
      const { input, mask, photo, params } = pass;
      const source = root.createBindGroup(sourceLayout, {
        source: input.createView(d.texture2d(d.f32)),
        mask: mask().createView(d.texture2d(d.f32)),
      });
      const cells = cellsOf(photo, params);
      drawFinish(source, mapsOf(source, cells, pass, params.keep > 0), pass);
    };
  },
});
