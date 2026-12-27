import type { TgpuRoot } from "typegpu";
import type { Size } from "../passes/framing";
import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/**
 * Clarity and dehaze compare a pixel with a wide area around it. The area is
 * described on a small map, by a guided filter: next to an edge it follows the
 * pixel's own side, so that no halo shows.
 */

/** Cells of the map along the longest side of the whole photo. */
const MapSide = 192;
/** Cells on each side that count as around. */
const Reach = 4;
/** Pixels looked at in a cell, along each side. */
const Samples = 8;

/** How much brightness, and haze, may vary in an area that is still smooth. */
const Smooth = d.vec2f(0.01, 0.002);
/** The most haze that is taken out, so that a gray wall does not turn black. */
const MostHaze = 0.8;

/** Haze lifts the darkest channel: in clear air one of them is close to 0. */
const darkest = (color: d.v3f): number => {
  "use gpu";
  return std.saturate(std.min(color.x, color.y, color.z));
};

/** What a cell keeps of a color: brightness and haze, and the square of each. */
export const statsOf = (color: d.v3f): d.v4f => {
  "use gpu";
  const values = d.vec2f(std.saturate(luma(color)), darkest(color));
  return d.vec4f(values, values.mul(values));
};

/**
 * From the average of those over an area: a factor for the pixel's own value,
 * then what to add. Where nothing varies that is the average.
 */
export const coefficientsOf = (stats: d.v4f): d.v4f => {
  "use gpu";
  const mean = stats.xy;
  const varies = std.max(stats.zw.sub(mean.mul(mean)), d.vec2f(0));
  const own = varies.div(varies.add(Smooth));
  return d.vec4f(own, mean.mul(d.vec2f(1).sub(own)));
};

/** A color, given how its area is described, with `settings` for each effect. */
export const applyPresence = (
  color: d.v3f,
  around: d.v4f,
  settings: d.v2f,
): d.v3f => {
  "use gpu";
  const bright = std.saturate(luma(color));
  const base = around.x * bright + around.z;
  // Black and white stay what they are.
  const middle = 4 * bright * (1 - bright);
  const clear = color.add((bright - base) * middle * settings.x);

  const veil = std.saturate(around.y * darkest(color) + around.w);
  const haze = std.max(settings.y, 0) * veil * MostHaze;
  const dehazed = std.max(
    clear.sub(haze).div(1 - haze),
    std.min(clear, d.vec3f(0)),
  );
  return std.mix(dehazed, d.vec3f(0.9), std.max(-settings.y, 0) * 0.6);
};

const Settings = d.struct({
  strength: d.vec2f,
  /** Pixels of the drawing in a cell, and cells in the map. */
  cell: d.f32,
  map: d.vec2f,
  /** Where the first cell starts, at or before the first pixel. */
  first: d.vec2f,
});

const layout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  source: { texture: d.texture2d(d.f32) },
});
const mapLayout = tgpu.bindGroupLayout({
  map: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});
const pixelIn = { position: d.builtin.position };

export const shrink = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(
  ({ position }) => {
    "use gpu";
    const cell = layout.$.settings.cell;
    const start = std
      .floor(position.xy)
      .mul(cell)
      .add(layout.$.settings.first);
    const last = d.vec2f(std.textureDimensions(layout.$.source)).sub(1);
    let sum = d.vec4f(0);
    for (let y = 0; y < Samples; y++) {
      for (let x = 0; x < Samples; x++) {
        const at = start.add(
          d.vec2f(d.f32(x) + 0.5, d.f32(y) + 0.5).mul(cell / Samples),
        );
        const pixel = d.vec2u(std.clamp(at, d.vec2f(0), last));
        sum = sum.add(
          statsOf(std.textureLoad(layout.$.source, pixel, 0).xyz),
        );
      }
    }
    return sum.div(Samples * Samples);
  },
);

/** The average of the map around a cell. */
const areaAt = (position: d.v2f): d.v4f => {
  "use gpu";
  const last = d.vec2i(std.textureDimensions(mapLayout.$.map)).sub(1);
  let sum = d.vec4f(0);
  for (let dy = -Reach; dy <= Reach; dy++) {
    for (let dx = -Reach; dx <= Reach; dx++) {
      const at = d.vec2i(position).add(d.vec2i(dx, dy));
      const inside = std.clamp(at, d.vec2i(0), last);
      sum = sum.add(std.textureLoad(mapLayout.$.map, inside, 0));
    }
  }
  return sum.div((2 * Reach + 1) ** 2);
};

export const describeArea = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(
  ({ position }) => {
    "use gpu";
    return coefficientsOf(areaAt(position.xy));
  },
);

export const smooth = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(
  ({ position }) => {
    "use gpu";
    return areaAt(position.xy);
  },
);

export const finish = tgpu.fragmentFn({ in: pixelIn, out: d.vec4f })(
  ({ position }) => {
    "use gpu";
    const settings = layout.$.settings;
    const texel = std.textureLoad(
      layout.$.source,
      d.vec2u(position.xy),
      0,
    );
    const at = position.xy
      .sub(settings.first)
      .div(settings.map.mul(settings.cell));
    const around = std.textureSampleLevel(
      mapLayout.$.map,
      mapLayout.$.linear,
      at,
      0,
    );
    const color = applyPresence(texel.xyz, around, settings.strength);
    return d.vec4f(color, texel.w);
  },
);

function createStage(root: TgpuRoot) {
  const targets = { format: WorkingFormat } as const;
  const vertex = common.fullScreenTriangle;
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
  });
  const settings = root.createBuffer(Settings).$usage("uniform");
  const pipelines = {
    shrink: root.createRenderPipeline({ vertex, fragment: shrink, targets }),
    describe: root.createRenderPipeline({ vertex, fragment: describeArea, targets }),
    smooth: root.createRenderPipeline({ vertex, fragment: smooth, targets }),
    finish: root.createRenderPipeline({ vertex, fragment: finish, targets }),
  };
  const newMap = (size: readonly [number, number]) =>
    root
      .createTexture({ size, format: WorkingFormat })
      .$usage("sampled", "render");
  let size: readonly [number, number] = [1, 1];
  let maps = [newMap(size), newMap(size)] as const;
  return {
    linear,
    settings,
    pipelines,
    mapsOf(wanted: readonly [number, number]) {
      if (wanted[0] !== size[0] || wanted[1] !== size[1]) {
        maps.forEach((map) => map.destroy());
        size = wanted;
        maps = [newMap(size), newMap(size)];
      }
      return maps;
    },
  };
}

/** Pixels in a cell. By the photo, so that a crop or an export looks alike. */
const cellOf = (photo: Size) =>
  Math.max(1, Math.max(photo.width, photo.height) / MapSide);

export const presence = definePassPlugin({
  id: "presence",
  label: "Presence",
  icon: "gem",
  params: {
    clarity: { label: "Clarity", default: 0, min: -1, max: 1, step: 0.01 },
    dehaze: { label: "Dehaze", default: 0, min: -1, max: 1, step: 0.01 },
  },
  // The average of averages, and the cells in between.
  reach: ({ photo }) => {
    const reach = Math.ceil(cellOf(photo) * (2 * Reach + 2));
    return { width: reach, height: reach };
  },
  create: (root) => {
    const { linear, settings, pipelines, mapsOf } = createStage(root);
    return ({ input, output, width, height, photo, origin, params }) => {
      const cell = cellOf(photo);
      // Cells stay where they are in the frame, whichever part is drawn.
      const [left, top] = [origin.x % cell, origin.y % cell];
      const size = [
        Math.ceil((left + width) / cell),
        Math.ceil((top + height) / cell),
      ] as const;
      const [one, other] = mapsOf(size);
      settings.write({
        strength: d.vec2f(params.clarity, params.dehaze),
        cell,
        map: d.vec2f(...size),
        first: d.vec2f(-left, -top),
      });
      const group = root.createBindGroup(layout, {
        settings,
        source: input.createView(d.texture2d(d.f32)),
      });
      const read = (map: typeof one) =>
        root.createBindGroup(mapLayout, {
          map: map.createView(d.texture2d(d.f32)),
          linear,
        });
      pipelines.shrink.with(group).withColorAttachment({ view: one }).draw(3);
      pipelines.describe
        .with(read(one))
        .withColorAttachment({ view: other })
        .draw(3);
      pipelines.smooth
        .with(read(other))
        .withColorAttachment({ view: one })
        .draw(3);
      pipelines.finish
        .with(group)
        .with(read(one))
        .withColorAttachment({ view: output })
        .draw(3);
    };
  },
});
