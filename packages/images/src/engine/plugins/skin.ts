import type { TgpuBindGroup, TgpuRoot } from "typegpu";
import type { Size } from "../passes/framing";
import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/**
 * Retouches skin without wiping it away. A photo is seen as three layers: what
 * is finer than a cell of the map, such as pores, what is about as large as a
 * blotch, and the shape of the face under it. Only the middle one is changed.
 *
 * It knows nothing about skin: a mask of people says where that is.
 */

/** Cells of the map along the longest side of the photo, at the middle size. */
const MapSide = 750;
/** Cells on each side that count as around a blotch. */
const Reach = 4;
/** Pixels looked at in a cell, along each side. */
const Samples = 4;
/** Cells of the map in one of the wide map, along each side. */
const Wide = 4;
/** Wide cells on each side that tell the tone of a place. */
const ToneReach = 6;

/** How much brightness may vary where there are blotches, and no features. */
const Smooth = 0.003;
/** How far brightness and tint may be from the skin around, and be skin too. */
const NearBright = 0.25;
const NearTint = 0.08;
/** The same for a highlight, which has less color. Teeth and eyes have none. */
const NearShine = 0.16;

/** A line is up to about so much darker than its skin. A nostril is far more. */
const LineDark = 0.1;

const tintOf = (color: d.v3f): d.v3f => {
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

/**
 * From the average of cells: a factor for the brightness of a place, then what
 * to add, which gives the brightness without blotches. Where a lot varies there
 * is an eye or an edge, and the brightness stays as it is.
 */
export const shapeOf = (area: d.v4f): d.v2f => {
  "use gpu";
  const mean = luma(area.xyz);
  const varies = std.max(area.w - mean * mean, 0);
  const own = varies / (varies + Smooth);
  return d.vec2f(own, mean * (1 - own));
};

/** How much one color says about the tone of the skin that another is of. */
export const alikeness = (color: d.v3f, other: d.v3f): number => {
  "use gpu";
  const bright = luma(color) - luma(other);
  const tint = tintOf(color).sub(tintOf(other));
  return std.exp(
    (-bright * bright) / (2 * NearBright * NearBright) -
      std.dot(tint, tint) / (2 * NearTint * NearTint),
  );
};

/**
 * A color retouched, given its cell, the shape and the tone there. `settings`
 * is how much to smooth, to even out, to take off shine and to soften lines.
 */
export const applySkin = (
  color: d.v3f,
  cell: d.v3f,
  shape: d.v2f,
  tone: d.v3f,
  settings: d.v4f,
): d.v3f => {
  "use gpu";
  const bright = luma(cell);
  const blotch = bright - (shape.x * bright + shape.y);
  // The same without a feature being kept: a line is one, if a faint one.
  const mean = shape.y / std.max(1 - shape.x, 0.01);
  const smoothed = bright - settings.x * blotch;
  const line = std.min(smoothed - mean, 0);
  const faint = std.exp((-line * line) / (2 * LineDark * LineDark));
  const toneBright = std.max(luma(tone), 0.05);

  // In the shade, skin has less color to it, and is as even.
  const own = tintOf(cell);
  const even = tintOf(tone).mul(std.min(bright / toneBright, 1.5));
  const away = even.sub(own);
  // Lips, paint and freckles that someone drew are not uneven skin.
  const apart = std.dot(away, away);
  const near = std.exp(-apart / (2 * NearTint * NearTint));

  const shine =
    std.max(bright - toneBright, 0) *
    std.exp(-apart / (2 * NearShine * NearShine));
  const dull = settings.z * (shine / (shine + 0.1));
  const recolor = std.max(settings.y, dull) * near;
  return color
    .add(away.mul(recolor))
    .sub(settings.x * blotch)
    .sub(settings.w * line * faint)
    .sub(settings.z * 0.7 * shine);
};

const Settings = d.struct({
  strength: d.vec4f,
  /** Pixels of the drawing in a cell. */
  cell: d.f32,
  /** Where the first cell starts, at or before the first pixel. */
  first: d.vec2f,
});

const layout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  source: { texture: d.texture2d(d.f32) },
});
const mapLayout = tgpu.bindGroupLayout({
  map: { texture: d.texture2d(d.f32) },
});
const finishLayout = tgpu.bindGroupLayout({
  cells: { texture: d.texture2d(d.f32) },
  shapes: { texture: d.texture2d(d.f32) },
  tones: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});
const pixelIn = { position: d.builtin.position };

export const shrink = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const cell = layout.$.settings.cell;
  const start = std.floor(position.xy).mul(cell).add(layout.$.settings.first);
  const last = d.vec2f(std.textureDimensions(layout.$.source)).sub(1);
  let sum = d.vec4f(0);
  for (let y = 0; y < Samples; y++) {
    for (let x = 0; x < Samples; x++) {
      const at = start.add(
        d.vec2f(d.f32(x) + 0.5, d.f32(y) + 0.5).mul(cell / Samples),
      );
      const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
      sum = sum.add(cellOf(std.textureLoad(layout.$.source, pixel, 0).xyz));
    }
  }
  return sum.div(Samples * Samples);
});

/** A cell of the map. Beyond the edges it is that of the edge. */
const mapAt = (x: number, y: number): d.v4f => {
  "use gpu";
  const last = d.vec2i(std.textureDimensions(mapLayout.$.map)).sub(1);
  const inside = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
  return std.textureLoad(mapLayout.$.map, inside, 0);
};

/** The average of the map around a cell. */
const areaAt = (position: d.v2f): d.v4f => {
  "use gpu";
  const at = d.vec2i(position);
  let sum = d.vec4f(0);
  for (let dy = -Reach; dy <= Reach; dy++) {
    for (let dx = -Reach; dx <= Reach; dx++) {
      sum = sum.add(mapAt(at.x + dx, at.y + dy));
    }
  }
  return sum.div((2 * Reach + 1) ** 2);
};

export const describeShape = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  return d.vec4f(shapeOf(areaAt(position.xy)), 0, 1);
});

export const blur = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  return areaAt(position.xy);
});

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

export const findTone = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  const own = mapAt(at.x, at.y).xyz;
  let sum = d.vec4f(0);
  for (let dy = -ToneReach; dy <= ToneReach; dy++) {
    for (let dx = -ToneReach; dx <= ToneReach; dx++) {
      const other = mapAt(at.x + dx, at.y + dy).xyz;
      const weight = alikeness(own, other);
      sum = sum.add(d.vec4f(other.mul(weight), weight));
    }
  }
  return sum.div(sum.w);
});

export const finish = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(({
  position,
}) => {
  "use gpu";
  const settings = layout.$.settings;
  const texel = std.textureLoad(layout.$.source, d.vec2u(position.xy), 0);
  const at = position.xy.sub(settings.first).div(settings.cell);
  const cells = finishLayout.$.cells;
  const shapes = finishLayout.$.shapes;
  const tones = finishLayout.$.tones;
  const linear = finishLayout.$.linear;
  const inCells = at.div(d.vec2f(std.textureDimensions(cells)));
  const inTones = at.div(d.vec2f(std.textureDimensions(tones)).mul(Wide));
  const color = applySkin(
    texel.xyz,
    std.textureSampleLevel(cells, linear, inCells, 0).xyz,
    std.textureSampleLevel(shapes, linear, inCells, 0).xy,
    std.textureSampleLevel(tones, linear, inTones, 0).xyz,
    settings.strength,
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
    return {
      cells: newMap(size),
      sharp: newMap(size),
      shapes: newMap(size),
      wide: newMap(wide),
      tones: newMap(wide),
    };
  };
  let size: MapSize = [1, 1];
  let maps = newMaps(size);
  return {
    linear: root.createSampler({ magFilter: "linear", minFilter: "linear" }),
    settings: root.createBuffer(Settings).$usage("uniform"),
    pipelines: {
      shrink: pipelineOf(shrink),
      describe: pipelineOf(describeShape),
      blur: pipelineOf(blur),
      widen: pipelineOf(widen),
      findTone: pipelineOf(findTone),
      finish: pipelineOf(finish),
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

/** Pixels in a cell. By the photo, so that a crop or an export looks alike. */
const cellSide = (photo: Size, size: number) =>
  Math.max(
    1,
    (Math.max(photo.width, photo.height) / MapSide) * 4 ** (2 * size - 1),
  );

type Stage = ReturnType<typeof createStage>;
type SkinMaps = ReturnType<Stage["mapsOf"]>;
type SkinGroup = TgpuBindGroup<(typeof layout)["entries"]>;

/** Fills the maps, each from one before it. */
function drawMaps(
  root: TgpuRoot,
  { pipelines }: Stage,
  group: SkinGroup,
  maps: SkinMaps,
) {
  const read = (map: SkinMaps["cells"]) =>
    root.createBindGroup(mapLayout, {
      map: map.createView(d.texture2d(d.f32)),
    });
  pipelines.shrink
    .with(group)
    .withColorAttachment({ view: maps.cells })
    .draw(3);
  const steps = [
    [pipelines.describe, maps.cells, maps.sharp],
    [pipelines.blur, maps.sharp, maps.shapes],
    [pipelines.widen, maps.cells, maps.wide],
    [pipelines.findTone, maps.wide, maps.tones],
  ] as const;
  for (const [pipeline, from, to] of steps) {
    pipeline.with(read(from)).withColorAttachment({ view: to }).draw(3);
  }
}

export const skin = definePassPlugin({
  id: "skin",
  label: "Skin",
  icon: "smile",
  stage: "detail",
  hint: "Meant for a mask of people, with face and body skin.",
  params: {
    smooth: { label: "Smoothing", default: 0, min: 0, max: 1, step: 0.01 },
    lines: { label: "Softer lines", default: 0, min: 0, max: 1, step: 0.01 },
    size: { label: "Blotch size", default: 0.5, min: 0, max: 1, step: 0.01 },
    even: { label: "Even tone", default: 0, min: 0, max: 1, step: 0.01 },
    shine: { label: "Less shine", default: 0, min: 0, max: 1, step: 0.01 },
  },
  // The tone looks furthest, and the cells in between.
  reach: ({ photo, params }) => {
    const cells = (ToneReach + 2) * Wide;
    const reach = Math.ceil(cellSide(photo, params.size) * cells);
    return { width: reach, height: reach };
  },
  create: (root) => {
    const stage = createStage(root);
    const { linear, settings, pipelines, mapsOf } = stage;
    return ({ input, output, width, height, photo, origin, params }) => {
      const cell = cellSide(photo, params.size);
      // Wide cells stay where they are in the frame, whichever part is drawn.
      const wide = cell * Wide;
      const [left, top] = [origin.x % wide, origin.y % wide];
      const { smooth, even, shine, lines } = params;
      settings.write({
        strength: d.vec4f(smooth, even, shine, lines),
        cell,
        first: d.vec2f(-left, -top),
      });
      const group = root.createBindGroup(layout, {
        settings,
        source: input.createView(d.texture2d(d.f32)),
      });
      const maps = mapsOf([
        Math.ceil((left + width) / cell),
        Math.ceil((top + height) / cell),
      ]);
      drawMaps(root, stage, group, maps);
      const known = root.createBindGroup(finishLayout, {
        cells: maps.cells.createView(d.texture2d(d.f32)),
        shapes: maps.shapes.createView(d.texture2d(d.f32)),
        tones: maps.tones.createView(d.texture2d(d.f32)),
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
