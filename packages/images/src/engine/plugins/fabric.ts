import type { TgpuRoot } from "typegpu";
import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";
import {
  cellSide,
  mapAt,
  mapLayout,
  MapSettings,
  pixelIn,
  shrink,
  sourceLayout,
  tintOf,
  Wide,
  widen,
} from "./cell-maps";

/**
 * Takes creases out of clothes and backdrops, and the false colors that fine
 * fabric gets from a camera. A crease is lighter or darker than the fabric
 * around it, and moiré has another color: both are seen in cells, so that the
 * weave, which is finer, stays.
 *
 * It knows nothing about fabric: a mask of people says where that is.
 */

/** Wide cells on each side that tell the tone of the fabric. */
const ToneReach = 6;
/** From how far apart in brightness or tint a color is of something else. */
const OtherBright = 0.2;
const OtherTint = 0.18;
/** A crease differs by about so much. What does by far more is a seam or a print. */
const CreaseDeep = 0.14;
/** How strong a false color is. What is stronger was dyed or printed. */
const FalseTint = 0.12;
/** In the dark, less is a share of a brightness, which would lift its noise. */
const Darkest = 0.06;

/**
 * How much one color says about the fabric that another is of. Hair or skin
 * beside clothes say nothing at all, or every edge would get a glow.
 */
export const sameFabric = (color: d.v3f, other: d.v3f): number => {
  "use gpu";
  const bright = (luma(color) - luma(other)) / OtherBright;
  const tint = tintOf(color).sub(tintOf(other)).div(OtherTint);
  const alike = std.max(1 - bright * bright - std.dot(tint, tint), 0);
  return alike * alike;
};

/**
 * A color of fabric, given its cell and the tone around it. `creases` and
 * `moire` are how much of each is taken out.
 */
export const applyFabric = (
  color: d.v3f,
  cell: d.v3f,
  tone: d.v3f,
  creases: number,
  moire: number,
): d.v3f => {
  "use gpu";
  const bright = luma(cell);
  const toneBright = luma(tone);
  const fold = toneBright - bright;
  const soft = std.exp((-fold * fold) / (2 * CreaseDeep * CreaseDeep));
  const lift = (creases * soft * fold) / std.max(bright, Darkest);
  const flat = color.mul(1 + lift);

  // In the shade of a fold, fabric has less color to it.
  const shade = std.min(bright / std.max(toneBright, Darkest), 1.5);
  const away = tintOf(tone).mul(shade).sub(tintOf(color));
  const isFalse = std.exp(-std.dot(away, away) / (2 * FalseTint * FalseTint));
  return flat.add(away.mul(moire * isFalse));
};

/** From how lopsided fabric is that its tone counts less, and not at all. */
const Even = 0.05;
const Lopsided = 0.35;
/** So many cells to each side tell whether a place is on an edge. */
const EdgeReach = 3;
/** How much a place counts for its own tone, next to fabric that is like it. */
const Alone = 0.01;

const finishLayout = tgpu.bindGroupLayout({
  cells: { texture: d.texture2d(d.f32) },
  tones: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

/**
 * The tone of the fabric around, and how lopsided that is: next to an edge there
 * is fabric on one side only, which tells the tone of that side.
 */
export const findFabric = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  const own = mapAt(at.x, at.y).xyz;
  let sum = d.vec4f(0);
  let side = d.vec2f(0);
  for (let dy = -ToneReach; dy <= ToneReach; dy++) {
    for (let dx = -ToneReach; dx <= ToneReach; dx++) {
      const other = mapAt(at.x + dx, at.y + dy).xyz;
      const weight = sameFabric(own, other);
      sum = sum.add(d.vec4f(other.mul(weight), weight));
      side = side.add(d.vec2f(d.f32(dx), d.f32(dy)).mul(weight));
    }
  }
  const lopsided = std.length(side) / (sum.w * ToneReach);
  return d.vec4f(sum.xyz.div(sum.w), lopsided);
});

/**
 * The tone at a place of the wide map, out of the four cells around it, and how
 * sure it is. Cells of something else count for nothing, so that an edge stays
 * as sharp as it was.
 */
const toneAt = (place: d.v2f, own: d.v3f): d.v4f => {
  "use gpu";
  const tones = finishLayout.$.tones;
  const last = d.vec2i(std.textureDimensions(tones)).sub(1);
  const from = place.sub(0.5);
  const first = std.floor(from);
  const part = from.sub(first);
  // With no fabric like it around, it is its own tone.
  let sum = d.vec4f(own, 0).mul(Alone);
  let weights = d.f32(Alone);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const at = std.clamp(d.vec2i(first).add(d.vec2i(x, y)), d.vec2i(0), last);
      const tone = std.textureLoad(tones, at, 0);
      const near =
        std.mix(1 - part.x, part.x, d.f32(x)) *
        std.mix(1 - part.y, part.y, d.f32(y));
      const weight = near * sameFabric(own, tone.xyz);
      sum = sum.add(tone.mul(weight));
      weights += weight;
    }
  }
  const tone = sum.div(weights);
  return d.vec4f(tone.xyz, 1 - std.smoothstep(Even, Lopsided, tone.w));
};

const cellAt = (place: d.v2f): d.v3f => {
  "use gpu";
  const cells = finishLayout.$.cells;
  const at = place.div(d.vec2f(std.textureDimensions(cells)));
  return std.textureSampleLevel(cells, finishLayout.$.linear, at, 0).xyz;
};

/** How far a place is from an edge of the fabric, up to 1. A crease is none. */
const clearOfEdges = (place: d.v2f, own: d.v3f): number => {
  "use gpu";
  const bright = luma(own);
  let most = d.f32(0);
  for (let side = -1; side <= 1; side += 2) {
    const by = d.f32(side * EdgeReach);
    const beside = luma(cellAt(place.add(d.vec2f(by, 0))));
    const above = luma(cellAt(place.add(d.vec2f(0, by))));
    most = std.max(most, std.abs(beside - bright), std.abs(above - bright));
  }
  return 1 - std.smoothstep(OtherBright / 2, OtherBright, most);
};

export const finishFabric = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const settings = sourceLayout.$.settings;
  const texel = std.textureLoad(sourceLayout.$.source, d.vec2u(position.xy), 0);
  const at = position.xy.sub(settings.first).div(settings.cell);
  const cell = cellAt(at);
  // A cell on an edge is a mix of both sides, and says nothing of either.
  const tone = toneAt(at.div(Wide), cell);
  const isSure =
    tone.w *
    clearOfEdges(at, cell) *
    std.smoothstep(0, 0.5, sameFabric(texel.xyz, cell));
  const color = applyFabric(
    texel.xyz,
    cell,
    tone.xyz,
    settings.strength.x * isSure,
    settings.strength.y * isSure,
  );
  return d.vec4f(color, texel.w);
});

type MapSize = readonly [number, number];

function createStage(root: TgpuRoot) {
  const pipelineOf = (fragment: typeof shrink) =>
    root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment,
      targets: { format: WorkingFormat },
    });
  const newMap = (size: MapSize) =>
    root
      .createTexture({ size, format: WorkingFormat })
      .$usage("sampled", "render");
  const newMaps = (size: MapSize) => {
    const wide = [
      Math.ceil(size[0] / Wide),
      Math.ceil(size[1] / Wide),
    ] as const;
    return { cells: newMap(size), wide: newMap(wide), tones: newMap(wide) };
  };
  let size: MapSize = [1, 1];
  let maps = newMaps(size);
  return {
    linear: root.createSampler({ magFilter: "linear", minFilter: "linear" }),
    settings: root.createBuffer(MapSettings).$usage("uniform"),
    pipelines: {
      shrink: pipelineOf(shrink),
      widen: pipelineOf(widen),
      findFabric: pipelineOf(findFabric),
      finish: pipelineOf(finishFabric),
    },
    mapsOf(wanted: MapSize) {
      if (wanted[0] !== size[0] || wanted[1] !== size[1]) {
        for (const map of Object.values(maps)) map.destroy();
        size = wanted;
        maps = newMaps(size);
      }
      return maps;
    },
  };
}

type FabricMaps = ReturnType<ReturnType<typeof createStage>["mapsOf"]>;
const readable = (map: FabricMaps["cells"]) =>
  map.createView(d.texture2d(d.f32));

const share = { default: 0, min: 0, max: 1, step: 0.01 } as const;

export const fabric = definePassPlugin({
  id: "fabric",
  label: "Fabric",
  icon: "shirt",
  stage: "detail",
  hint: "Meant for a mask of people, with clothes or the backdrop.",
  params: {
    creases: { label: "Softer creases", ...share },
    size: { label: "Crease size", ...share, default: 0.5 },
    moire: { label: "Less moiré", ...share },
  },
  // One more cell on each side is mixed in where the maps are read.
  reach: ({ photo, params }) => {
    const reach = Math.ceil(
      cellSide(photo, params.size) * (ToneReach + 2) * Wide,
    );
    return { width: reach, height: reach };
  },
  create: (root) => {
    const { linear, settings, pipelines, mapsOf } = createStage(root);
    return ({ input, output, width, height, photo, origin, params }) => {
      const cell = cellSide(photo, params.size);
      // Wide cells stay where they are in the frame, whichever part is drawn.
      const wide = cell * Wide;
      const [left, top] = [origin.x % wide, origin.y % wide];
      settings.write({
        strength: d.vec4f(params.creases, params.moire, 0, 0),
        cell,
        first: d.vec2f(-left, -top),
      });
      const group = root.createBindGroup(sourceLayout, {
        settings,
        source: input.createView(d.texture2d(d.f32)),
      });
      const maps = mapsOf([
        Math.ceil((left + width) / cell),
        Math.ceil((top + height) / cell),
      ]);
      pipelines.shrink
        .with(group)
        .withColorAttachment({ view: maps.cells })
        .draw(3);
      const steps = [
        [pipelines.widen, maps.cells, maps.wide],
        [pipelines.findFabric, maps.wide, maps.tones],
      ] as const;
      for (const [pipeline, from, to] of steps) {
        const map = root.createBindGroup(mapLayout, { map: readable(from) });
        pipeline.with(map).withColorAttachment({ view: to }).draw(3);
      }
      const known = root.createBindGroup(finishLayout, {
        ...{ cells: readable(maps.cells), tones: readable(maps.tones) },
        linear,
      });
      pipelines.finish
        .with(group)
        .with(known)
        .withColorAttachment({ view: output })
        .draw(3);
    };
  },
});
