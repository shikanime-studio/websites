import type { TgpuBindGroup, TgpuBuffer, TgpuRoot, UniformFlag } from "typegpu";
import type { PeoplePart } from "../graph/people";
import type { PhotoReader } from "./lens";
import tgpu, { common, d, std } from "typegpu";
import { PhotoParts } from "../graph/people";
import { WorkingFormat } from "../plugin";

/**
 * Finds the edge between people and their backdrop as finely as the photo has
 * it, down to single hairs. No map knows about those. But near an edge, a place
 * has the color of the person, that of the backdrop, or a blend of the two, and
 * how much of each is in it is how much of the person is there.
 *
 * So both colors are averaged from the places around that are surely one or the
 * other. Where a color is no blend of them, or the two are alike, it says
 * nothing, and the mask stays as it was.
 */

/** How far around a place its two colors come from, in cells of the map. */
const Spread = 6;
/** Cells looked at on each side: beyond them, next to nothing counts. */
export const NearReach = 12;
/** Shares as near to nothing as this are nothing, and the same with all. */
const Doubt = 0.15;
/** How much of a cell has to be one side for its color to be of that side. */
const Sure = 0.9;
/** How far a color can be from any blend, where black and white are 1 apart. */
const Off = 0.1;
/** From how far apart the two colors tell something, to where they tell all. */
const Apart = [0.1, 0.3] as const;
/** What there has to be of both sides around. Far from an edge there is not. */
const Both = 0.1;

const OtherParts = PhotoParts.filter((part) => part !== "backdrop");

/** The masks that end where the backdrop starts, or in single hairs. */
const FineMasks: ReadonlyArray<readonly PeoplePart[]> = [
  ["backdrop"],
  ["hair"],
  OtherParts,
];

/** Whether a mask of these parts has an edge that is worth to be this fine. */
export const isCutOut = (parts: readonly PeoplePart[]): boolean =>
  FineMasks.some((fine) =>
    PhotoParts.every((part) => fine.includes(part) === parts.includes(part)),
  );

/**
 * What a cell says, without its doubts. A model gives a plain wall a little less
 * than all of it, and what was there would still shine through a new backdrop.
 */
export const decided = (cover: number): number => {
  "use gpu";
  return std.smoothstep(Doubt, 1 - Doubt, cover);
};

/** How surely a cell is all of the mask, or all of what is not in it. */
export const surenessOf = (cover: number, ofMask: number): number => {
  "use gpu";
  const share = std.select(1 - cover, cover, ofMask === 1);
  return std.smoothstep(Sure, 1, share);
};

/**
 * How much of a place is in the mask, by its color. `inside` and `outside` are
 * the colors around on both sides, each times how much of it there is, which is
 * last. `found` is what the map says.
 */
export const shareOf = (
  color: d.v3f,
  inside: d.v4f,
  outside: d.v4f,
  found: number,
): number => {
  "use gpu";
  const own = inside.xyz.div(std.max(inside.w, 1e-3));
  const other = outside.xyz.div(std.max(outside.w, 1e-3));
  const line = own.sub(other);
  const long = std.length(line);
  const from = color.sub(other);
  const share = std.saturate(std.dot(from, line) / std.max(long * long, 1e-4));
  const away = from.sub(line.mul(share));
  const blended = std.exp(-std.dot(away, away) / (2 * Off * Off));
  const told = std.smoothstep(Apart[0], Apart[1], long);
  const near = std.smoothstep(0, Both, std.min(inside.w, outside.w));
  return std.mix(found, share, blended * told * near);
};

const Around = d.struct({
  /** From one cell to the next that is looked at. */
  step: d.vec2f,
  /** Whether the colors are those in the mask. */
  ofMask: d.u32,
});

const aroundLayout = tgpu.bindGroupLayout({ around: { uniform: Around } });
const nearLayout = tgpu.bindGroupLayout({
  near: { texture: d.texture2d(d.f32) },
});
export const sidesLayout = tgpu.bindGroupLayout({
  inside: { texture: d.texture2d(d.f32) },
  outside: { texture: d.texture2d(d.f32) },
});

const nearWeight = (i: number): number => {
  "use gpu";
  return std.exp((-i * i) / (2 * Spread * Spread));
};

/** Averages along one direction. Beyond the edge is what is at the edge. */
const createAverage =
  (readCell: (cell: d.v2f) => d.v4f, cells: () => d.v2f) =>
  (position: d.v2f): d.v4f => {
    "use gpu";
    const last = cells().sub(1);
    const middle = std.floor(position);
    let sum = d.vec4f(0);
    let total = d.f32(0);
    for (let i = -NearReach; i <= NearReach; i++) {
      const wanted = middle.add(aroundLayout.$.around.step.mul(d.f32(i)));
      const weight = nearWeight(d.f32(i));
      const cell = std.clamp(wanted, d.vec2f(0), last);
      sum = sum.add(readCell(cell).mul(weight));
      total += weight;
    }
    return sum.div(total);
  };

const averageAgain = createAverage(
  (cell) => {
    "use gpu";
    return std.textureLoad(nearLayout.$.near, d.vec2u(cell), 0);
  },
  () => {
    "use gpu";
    return d.vec2f(std.textureDimensions(nearLayout.$.near));
  },
);

export const againFragment = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  return averageAgain(position.xy);
});

/**
 * Averages the colors on one side of a mask along one direction, given how to
 * read the map and the photo around a cell of it.
 */
export const createSidesReader = (
  readCell: (cell: d.v2f) => number,
  readAround: PhotoReader,
  cells: () => d.v2f,
) =>
  createAverage((cell) => {
    "use gpu";
    const sure = surenessOf(readCell(cell), aroundLayout.$.around.ofMask);
    const color = readAround(cell.add(0.5).div(cells())).xyz;
    return d.vec4f(color.mul(sure), sure);
  }, cells);

type SidesGroup = TgpuBindGroup<(typeof sidesLayout)["entries"]>;
type AroundBuffer = TgpuBuffer<typeof Around> & UniformFlag;

/** Which way a pass looks, and on which side of the mask. */
function createLooks(root: TgpuRoot) {
  const lookOf = (step: readonly [number, number], ofMask: number) => {
    const around: AroundBuffer = root
      .createBuffer(Around, { step: d.vec2f(...step), ofMask })
      .$usage("uniform");
    return root.createBindGroup(aroundLayout, { around });
  };
  return {
    down: lookOf([0, 1], 0),
    inside: lookOf([1, 0], 1),
    outside: lookOf([1, 0], 0),
  };
}

/** Draws the colors on both sides of a mask, for `shareOf`. */
export function createSidesStage(
  root: TgpuRoot,
  sidesFragment: typeof againFragment,
) {
  const pipelineOf = (fragment: typeof sidesFragment) =>
    root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment,
      targets: { format: WorkingFormat },
    });
  const first = pipelineOf(sidesFragment);
  const again = pipelineOf(againFragment);
  const looks = createLooks(root);

  /** `use` gets the map and the photo, and has to have drawn when it returns. */
  return <Map extends TgpuBindGroup>(
    size: readonly [number, number],
    map: Map,
    use: (sides: SidesGroup) => void,
  ) => {
    const newTexture = () =>
      root
        .createTexture({ size, format: WorkingFormat })
        .$usage("sampled", "render");
    const [half, inside, outside] = [newTexture(), newTexture(), newTexture()];
    const near = root.createBindGroup(nearLayout, {
      near: half.createView(d.texture2d(d.f32)),
    });
    const { down } = looks;
    for (const [view, look] of [
      [inside, looks.inside],
      [outside, looks.outside],
    ] as const) {
      first.with(map).with(look).withColorAttachment({ view: half }).draw(3);
      again.with(near).with(down).withColorAttachment({ view }).draw(3);
    }
    use(
      root.createBindGroup(sidesLayout, {
        inside: inside.createView(d.texture2d(d.f32)),
        outside: outside.createView(d.texture2d(d.f32)),
      }),
    );
    for (const texture of [half, inside, outside]) texture.destroy();
  };
}
