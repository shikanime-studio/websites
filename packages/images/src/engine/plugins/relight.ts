import type { TgpuRoot } from "typegpu";
import type { PassInput } from "../plugin";
import tgpu, { common, d, std } from "typegpu";
import { hueColor } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";
import { hueTrack, purityTrack } from "../tracks";

/**
 * Puts another lamp in the scene, in front of people or behind them, and turns
 * down the light that was there.
 *
 * A photo doesn't say how deep anything is. But it is known where people are,
 * and those are round: their middle faces the camera, and their edges turn
 * away. So the map of people is blurred, narrowly for arms and faces and widely
 * for bodies, and its slopes are taken for theirs. All else is a wall behind.
 */

/** Cells of the map along the longest side of the photo. */
const MapSide = 256;
/** Pixels looked at in a cell, along each side. */
const Samples = 4;
/** How far the map is blurred, in cells: for what is thin, and what is wide. */
const Blurs = [2, 7] as const;
/** So many times that is looked at to each side. */
const BlurReach = 2;
/** How steep the slopes of each are taken for. */
const Steep = [2.2, 9] as const;

/** How far the wall is behind the people, in heights of the frame. */
const WallAway = 0.6;
/** How bright the lamp is close by, next to the light that was there. */
const Bright = 5;
/** Between the numbers of a color and light itself. */
const Gamma = 2.2;
/** How much of what gets brighter than white is held back. */
const Held = 0.5;

/** Which way someone faces at a place, from the slopes of the blurred maps. */
export const facing = (slope: d.v2f): d.v3f => {
  "use gpu";
  return std.normalize(d.vec3f(slope.mul(-1), 1));
};

/**
 * How much of a lamp gets to a place that faces `way`. `lamp` is where that is
 * from there, in heights of the frame, and at the distance `reach` half of its
 * light is left.
 */
export const lightFrom = (lamp: d.v3f, way: d.v3f, reach: number): number => {
  "use gpu";
  const far = std.max(std.length(lamp), 0.0001);
  const turned = std.max(std.dot(lamp.div(far), way), 0);
  const faded = 1 / (1 + (far * far) / (reach * reach));
  return turned * faded;
};

/** A color in another light: 1 is as much of it as there was. */
export const inLight = (color: d.v3f, light: d.v3f): d.v3f => {
  "use gpu";
  const seen = std.max(color, d.vec3f(0));
  const bright = std.pow(std.min(seen, d.vec3f(1)), d.vec3f(Gamma));
  const more = std.max(light.sub(1), d.vec3f(0));
  const held = d.vec3f(1).add(bright.mul(more).mul(Held));
  return seen.mul(std.pow(light.div(held), d.vec3f(1 / Gamma)));
};

const Settings = d.struct({
  /** Across and down, in heights of the frame, and towards the camera. */
  lamp: d.vec3f,
  color: d.vec3f,
  strength: d.f32,
  reach: d.f32,
  /** How much is left of the light that was there. */
  left: d.f32,
  /** Where the drawing starts in the frame, in pixels, and the frame's height. */
  origin: d.vec2f,
  height: d.f32,
  /** Pixels in a cell, and where the first cell starts. */
  cell: d.f32,
  first: d.vec2f,
});

const layout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  source: { texture: d.texture2d(d.f32) },
  people: { texture: d.texture2d(d.f32) },
});
const Step = d.struct({ way: d.vec2i, blur: d.f32 });
const blurLayout = tgpu.bindGroupLayout({
  step: { uniform: Step },
  cells: { texture: d.texture2d(d.f32) },
});
const finishLayout = tgpu.bindGroupLayout({
  thin: { texture: d.texture2d(d.f32) },
  wide: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});
const pixelIn = { position: d.builtin.position };

export const gatherPeople = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const cell = layout.$.settings.cell;
  const start = std.floor(position.xy).mul(cell).add(layout.$.settings.first);
  const last = d.vec2f(std.textureDimensions(layout.$.people)).sub(1);
  let sum = d.f32(0);
  for (let y = 0; y < Samples; y++) {
    for (let x = 0; x < Samples; x++) {
      const at = start.add(
        d.vec2f(d.f32(x) + 0.5, d.f32(y) + 0.5).mul(cell / Samples),
      );
      const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
      sum += std.textureLoad(layout.$.people, pixel, 0).x;
    }
  }
  return d.vec4f(sum / (Samples * Samples));
});

export const blurPeople = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  const step = blurLayout.$.step;
  const last = d.vec2i(std.textureDimensions(blurLayout.$.cells)).sub(1);
  const reach = d.i32(step.blur * BlurReach);
  let sum = d.f32(0);
  let total = d.f32(0);
  for (let i = -reach; i <= reach; i++) {
    const cell = std.clamp(at.add(step.way.mul(i)), d.vec2i(0), last);
    const near = d.f32(i) / step.blur;
    const weight = std.exp(-0.5 * near * near);
    sum += std.textureLoad(blurLayout.$.cells, cell, 0).x * weight;
    total += weight;
  }
  return d.vec4f(sum / total);
});

const thinAt = (uv: d.v2f): number => {
  "use gpu";
  const map = finishLayout.$.thin;
  return std.textureSampleLevel(map, finishLayout.$.linear, uv, 0).x;
};

const wideAt = (uv: d.v2f): number => {
  "use gpu";
  const map = finishLayout.$.wide;
  return std.textureSampleLevel(map, finishLayout.$.linear, uv, 0).x;
};

export const shineLamp = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const settings = layout.$.settings;
  const pixel = d.vec2u(position.xy);
  const texel = std.textureLoad(layout.$.source, pixel, 0);
  const person = std.textureLoad(layout.$.people, pixel, 0).x;

  const cells = d.vec2f(std.textureDimensions(finishLayout.$.thin));
  const uv = position.xy.sub(settings.first).div(settings.cell).div(cells);
  const right = d.vec2f(1 / cells.x, 0);
  const down = d.vec2f(0, 1 / cells.y);
  const thin = d
    .vec2f(
      thinAt(uv.add(right)) - thinAt(uv.sub(right)),
      thinAt(uv.add(down)) - thinAt(uv.sub(down)),
    )
    .mul(Steep[0]);
  const wide = d
    .vec2f(
      wideAt(uv.add(right)) - wideAt(uv.sub(right)),
      wideAt(uv.add(down)) - wideAt(uv.sub(down)),
    )
    .mul(Steep[1]);

  const at = position.xy.add(settings.origin).div(settings.height);
  const away = settings.lamp.xy.sub(at);
  const onPerson = lightFrom(
    d.vec3f(away, settings.lamp.z),
    facing(thin.add(wide)),
    settings.reach,
  );
  const onWall = lightFrom(
    d.vec3f(away, settings.lamp.z + WallAway),
    d.vec3f(0, 0, 1),
    settings.reach,
  );
  const lit = std.mix(onWall, onPerson, person) * settings.strength * Bright;
  const light = d.vec3f(settings.left).add(settings.color.mul(lit));
  return d.vec4f(inLight(texel.xyz, light), texel.w);
});

const pipelineOf = (root: TgpuRoot, fragment: typeof gatherPeople) =>
  root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment,
    targets: { format: WorkingFormat },
  });

type MapSize = readonly [number, number];

function newMaps(root: TgpuRoot, size: MapSize) {
  const newMap = () =>
    root
      .createTexture({ size, format: WorkingFormat })
      .$usage("sampled", "render");
  return { cells: newMap(), half: newMap(), thin: newMap(), wide: newMap() };
}
type Maps = ReturnType<typeof newMaps>;

/** A map or a picture, as the shaders read it. */
const Read = d.texture2d(d.f32);

/** Blurs the cells into `thin` and `wide`, first across and then down. */
function createBlur(root: TgpuRoot) {
  const pipeline = pipelineOf(root, blurPeople);
  const steps = Blurs.map((blur) =>
    [d.vec2i(1, 0), d.vec2i(0, 1)].map((way) =>
      root.createBuffer(Step, { way, blur }).$usage("uniform"),
    ),
  );
  const spread = (
    { cells, half }: Maps,
    to: Maps["cells"],
    [across, down]: (typeof steps)[number],
  ) => {
    for (const [step, source, output] of [
      [across!, cells, half],
      [down!, half, to],
    ] as const) {
      const group = root.createBindGroup(blurLayout, {
        step,
        cells: source.createView(Read),
      });
      pipeline.with(group).withColorAttachment({ view: output }).draw(3);
    }
  };
  return (maps: Maps) => {
    spread(maps, maps.thin, steps[0]!);
    spread(maps, maps.wide, steps[1]!);
  };
}

/** The maps of people, blurred as much as each is for. */
function createMaps(root: TgpuRoot) {
  const blur = createBlur(root);
  let size: MapSize = [1, 1];
  let maps = newMaps(root, size);
  return {
    of(wanted: MapSize) {
      if (wanted[0] !== size[0] || wanted[1] !== size[1]) {
        for (const map of Object.values(maps)) map.destroy();
        size = wanted;
        maps = newMaps(root, size);
      }
      return maps;
    },
    blur: () => blur(maps),
  };
}

const cellOf = (photo: { readonly width: number; readonly height: number }) =>
  Math.max(1, Math.max(photo.width, photo.height) / MapSide);

/** Which part of the photo is drawn. */
type Lit = Pick<
  PassInput<never>,
  "width" | "height" | "photo" | "frame" | "origin"
>;

/** The cells that a part of the photo is under, and where the first begins. */
function gridOf({ photo, origin, width, height }: Lit) {
  const cell = cellOf(photo);
  // Cells stay where they are in the frame, whichever part is drawn.
  const [left, top] = [origin.x % cell, origin.y % cell];
  const size: MapSize = [
    Math.ceil((left + width) / cell),
    Math.ceil((top + height) / cell),
  ];
  return { cell, size, first: d.vec2f(-left, -top) };
}

type Lamp = Record<
  | "strength"
  | "darken"
  | "across"
  | "down"
  | "front"
  | "reach"
  | "hue"
  | "richness",
  number
>;

/** The lamp as its shader reads it. */
const lampOf = (params: Lamp, { frame, origin }: Lit) => ({
  lamp: d.vec3f(
    params.across * (frame.width / frame.height),
    params.down,
    params.front,
  ),
  color: std.mix(d.vec3f(1), hueColor(params.hue), params.richness),
  ...{ strength: params.strength, reach: params.reach },
  left: (1 - params.darken) ** Gamma,
  origin: d.vec2f(origin.x, origin.y),
  height: frame.height,
});

const Unit = { min: 0, max: 1, step: 0.01 } as const;

export const relight = definePassPlugin({
  id: "relight",
  label: "Relight",
  icon: "lamp",
  looksAlike: true,
  stage: "finish",
  controls: [
    { kind: "wheel", label: "Lamp color", hue: "hue", amount: "richness" },
  ],
  params: {
    strength: { label: "Lamp", default: 0, ...Unit },
    darken: { label: "Darken the scene", default: 0, ...Unit },
    across: {
      ...{ label: "Lamp across", default: 0.2 },
      ...{ min: -0.5, max: 1.5, step: 0.01 },
    },
    down: {
      ...{ label: "Lamp down", default: 0.2 },
      ...{ min: -0.5, max: 1.5, step: 0.01 },
    },
    front: {
      ...{ label: "Behind or in front", default: 0.4 },
      ...{ min: -0.5, max: 1.5, step: 0.01 },
    },
    reach: {
      ...{ label: "How far it reaches", default: 0.6 },
      ...{ min: 0.1, max: 2, step: 0.01 },
    },
    hue: {
      ...{ label: "Lamp hue", default: 0.09, ...Unit },
      track: () => hueTrack(0, 1),
    },
    richness: {
      ...{ label: "Lamp richness", default: 0.2, ...Unit },
      track: ({ hue = 0 }) => purityTrack(hue),
    },
  },
  looksAtPeople: true,
  reach: ({ photo }) => {
    const cells = Blurs[1] * BlurReach + 3;
    const reach = Math.ceil(cellOf(photo) * cells);
    return { width: reach, height: reach };
  },
  create: (root) => {
    const gather = pipelineOf(root, gatherPeople);
    const shine = pipelineOf(root, shineLamp);
    const maps = createMaps(root);
    const settings = root.createBuffer(Settings).$usage("uniform");
    const linear = root.createSampler({
      magFilter: "linear",
      minFilter: "linear",
    });
    return ({ input, output, people, params, ...drawn }) => {
      const { size, ...grid } = gridOf(drawn);
      const { cells, thin, wide } = maps.of(size);
      settings.write({ ...lampOf(params, drawn), ...grid });
      const group = root.createBindGroup(layout, {
        settings,
        source: input.createView(Read),
        people: people().createView(Read),
      });
      gather.with(group).withColorAttachment({ view: cells }).draw(3);
      maps.blur();
      const blurred = root.createBindGroup(finishLayout, {
        ...{ thin: thin.createView(Read), wide: wide.createView(Read), linear },
      });
      shine
        .with(group)
        .with(blurred)
        .withColorAttachment({ view: output })
        .draw(3);
    };
  },
});
