import type { TgpuBuffer, TgpuRoot, TgpuTextureView, UniformFlag } from "typegpu";
import type { Framing, Size } from "./framing";
import type { Spot } from "./overlay";
import type { WorkingTexture } from "./plugin";
import tgpu, { d, std } from "typegpu";
import { frameUvOf } from "./framing";
import { createLensReader, LensSchema } from "./lens";
import { WorkingFormat } from "./plugin";

/**
 * Covers spots of the photo with a clean place of it, before anything else is
 * done. A copy keeps the colors of that place. Healing keeps its texture, and
 * bends its colors so that they meet those around the spot.
 */

/** Places on the edge of a spot whose colors are compared. */
const EdgePlaces = 32;
/** Part of the radius over which the edge fades. */
const Softness = 0.25;

/** What to add at an edge place of a spot for its source to match it there. */
export type EdgeReader = (spot: number, edge: d.v2f) => d.v3f;

/**
 * What to add inside of the spot. The difference at the edge is carried inwards
 * as heat would spread (the Poisson kernel), so that no seam and no bump shows.
 * Places are in a disc: its middle is 0, and its edge is at 1.
 */
export const createHealer =
  (differenceAt: EdgeReader) =>
  (spot: number, place: d.v2f): d.v3f => {
    "use gpu";
    let sum = d.vec3f(0);
    let weights = d.f32(0);
    for (let i = 0; i < EdgePlaces; i++) {
      const angle = (d.f32(i) * 2 * Math.PI) / EdgePlaces;
      const edge = d.vec2f(std.cos(angle), std.sin(angle));
      const away = edge.sub(place);
      const weight = 1 / std.max(std.dot(away, away), 0.0001);
      sum = sum.add(differenceAt(spot, edge).mul(weight));
      weights += weight;
    }
    return sum.div(weights);
  };

/** A spot as the shader needs it: places, and how far a radius goes in each. */
export const SpotPlaceSchema = d.struct({
  /** In what is drawn. */
  middle: d.vec2f,
  across: d.vec2f,
  down: d.vec2f,
  /** In the photo as the camera stored it. */
  blemish: d.vec2f,
  clean: d.vec2f,
  right: d.vec2f,
  below: d.vec2f,
  /** The copy of the photo in which an edge place is one pixel. */
  level: d.f32,
  clone: d.u32,
});
export type SpotPlace = d.Infer<typeof SpotPlaceSchema>;

type Pair = readonly [number, number];
const minus = (a: Pair, b: Pair) => d.vec2f(a[0] - b[0], a[1] - b[1]);

/** Where the photo as displayed is in the one stored, turned by quarters. */
export function storedPlaceOf(quarterTurns: number, [x, y]: Pair): Pair {
  const angle = (quarterTurns * Math.PI) / 2;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [across, down] = [x - 0.5, y - 0.5];
  return [cos * across + sin * down + 0.5, cos * down - sin * across + 0.5];
}

export function placeSpot(
  { x, y, fromX, fromY, size, clone }: Spot,
  framing: Framing,
  photo: Size,
  quarterTurns: number,
): SpotPlace {
  const wide = (size * photo.height) / photo.width;
  const drawn = (at: Pair) => frameUvOf(framing, at);
  const stored = (at: Pair) => storedPlaceOf(quarterTurns, at);
  const [middle, blemish] = [drawn([x, y]), stored([x, y])];
  const edge = (2 * Math.PI * size * photo.height) / EdgePlaces;
  return {
    middle: d.vec2f(...middle),
    across: minus(drawn([x + wide, y]), middle),
    down: minus(drawn([x, y + size]), middle),
    blemish: d.vec2f(...blemish),
    clean: d.vec2f(...stored([fromX, fromY])),
    right: minus(stored([x + wide, y]), blemish),
    below: minus(stored([x, y + size]), blemish),
    level: Math.max(0, Math.log2(edge)),
    clone: Number(clone),
  };
}

const layout = tgpu.bindGroupLayout({
  spots: { storage: d.arrayOf(SpotPlaceSchema) },
  photo: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
  lens: { uniform: LensSchema },
});

/** The copy of the photo that `readEdge` reads: a smaller one for each step. */
const edgeLevel = tgpu.privateVar(d.f32);

const readEdge = createLensReader((uv) => {
  "use gpu";
  return std.textureSampleLevel(
    layout.$.photo,
    layout.$.linear,
    uv,
    edgeLevel.$,
  );
});

const readSource = createLensReader((uv) => {
  "use gpu";
  return std.textureSample(layout.$.photo, layout.$.linear, uv);
});

const corners = tgpu.const(d.arrayOf(d.vec2f, 6), [
  d.vec2f(-1, -1),
  d.vec2f(1, -1),
  d.vec2f(-1, 1),
  d.vec2f(-1, 1),
  d.vec2f(1, -1),
  d.vec2f(1, 1),
]);

export const spotVertex = tgpu.vertexFn({
  in: { vertex: d.builtin.vertexIndex, index: d.builtin.instanceIndex },
  out: {
    position: d.builtin.position,
    place: d.vec2f,
    index: d.interpolate("flat", d.u32),
  },
})(({ vertex, index }) => {
  "use gpu";
  const spot = layout.$.spots[index]!;
  const place = d.vec2f(corners.$[vertex]!);
  const uv = spot.middle
    .add(spot.across.mul(place.x))
    .add(spot.down.mul(place.y));
  return {
    position: d.vec4f(uv.x * 2 - 1, 1 - uv.y * 2, 0, 1),
    place,
    index,
  };
});

const changeAt = createHealer((index, edge) => {
  "use gpu";
  const spot = layout.$.spots[index]!;
  const from = spot.right.mul(edge.x).add(spot.below.mul(edge.y));
  edgeLevel.$ = spot.level;
  const blemish = readEdge(layout.$.lens, spot.blemish.add(from));
  const clean = readEdge(layout.$.lens, spot.clean.add(from));
  return blemish.xyz.sub(clean.xyz);
});

export const spotFragment = tgpu.fragmentFn({
  in: { place: d.vec2f, index: d.interpolate("flat", d.u32) },
  out: d.vec4f,
})(({ place, index }) => {
  "use gpu";
  const spot = layout.$.spots[index]!;
  const uv = spot.clean
    .add(spot.right.mul(place.x))
    .add(spot.below.mul(place.y));
  const clean = readSource(layout.$.lens, uv).xyz;
  let color = d.vec3f(clean);
  if (spot.clone === 0) {
    color = std.max(clean.add(changeAt(index, place)), d.vec3f(0));
  }
  const cover = 1 - std.smoothstep(1 - Softness, 1, std.length(place));
  return d.vec4f(color, cover);
});

/** Draws the spots over the photo, before its overlays. */
export function createRetouchStage(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: spotVertex,
    fragment: spotFragment,
    targets: {
      format: WorkingFormat,
      blend: {
        color: {
          srcFactor: "src-alpha",
          dstFactor: "one-minus-src-alpha",
          operation: "add",
        },
        // The photo stays as opaque as it was.
        alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" },
      },
    },
  });
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });

  return (
    image: WorkingTexture,
    photo: TgpuTextureView<d.WgslTexture2d<d.F32>>,
    places: SpotPlace[],
    lens: TgpuBuffer<typeof LensSchema> & UniformFlag,
  ) => {
    if (places.length === 0) return;
    const spots = root
      .createBuffer(d.arrayOf(SpotPlaceSchema, places.length), places)
      .$usage("storage");
    pipeline
      .with(root.createBindGroup(layout, { spots, photo, linear, lens }))
      .withColorAttachment({ view: image, loadOp: "load", storeOp: "store" })
      .draw(6, places.length);
    spots.destroy();
  };
}
