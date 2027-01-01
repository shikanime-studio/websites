import type {
  TgpuBindGroup,
  TgpuBuffer,
  TgpuRoot,
  TgpuTextureView,
  UniformFlag,
} from "typegpu";
import type { Spot } from "../graph/overlay";
import type { WorkingTexture } from "../plugin";
import type { Framing, Size } from "./framing";
import type { LensCorrection } from "./lens";
import type { ReshapeStage } from "./reshape";
import { Equal } from "effect";
import tgpu, { common, d, std } from "typegpu";
import { gridOf } from "../fill/cells";
import { readFloats } from "../gl/reading";
import { glOf } from "../gl/root";
import { WorkingFormat } from "../plugin";
import { coverOf, PieceSchema, piecesOf } from "./brush";
import { frameUvOf, FramingSchema, placeIn, toShaderFraming } from "./framing";
import { createLensReader, LensSchema } from "./lens";
import { shownBoxOf, takenPointOf } from "./reshape";

/**
 * Covers spots of the photo with a clean place of it, before anything else is
 * done. A spot is round, or as long as the stroke that painted it. A copy keeps
 * the colors of the clean place. Healing keeps its texture, and bends its colors
 * so that they meet those around the spot.
 */

/** Places on the edge of a round spot whose colors are compared. */
const RoundPlaces = 32;
/** At most as many for a long one, which has them further apart. */
const MostPlaces = 1024;
/** Part of the radius over which the edge fades. */
const Softness = 0.25;
/** The same for a removed object, of which nothing may be left at the edge. */
const FillSoftness = 0.1;

/** A place on the edge of a spot, in photo heights. */
export const EdgeSchema = d.struct({
  at: d.vec2f,
  spot: d.u32,
  /** How much of the edge it stands for. */
  weight: d.f32,
  /** What to add there for the clean place to match. */
  change: d.vec3f,
});
export type Edge = d.Infer<typeof EdgeSchema>;

/**
 * What to add inside of a spot. The difference at the edge is carried inwards as
 * heat would spread (in a round spot, the Poisson kernel), so that no seam and
 * no bump shows.
 */
export const createHealer =
  (edgeAt: (index: number) => Edge) =>
  (first: number, count: number, place: d.v2f): d.v3f => {
    "use gpu";
    let sum = d.vec3f(0);
    let weights = d.f32(0);
    for (let i = d.u32(0); i < count; i++) {
      const edge = edgeAt(first + i);
      const away = edge.at.sub(place);
      // A place on the edge itself must not divide by nothing.
      const weight = edge.weight / std.max(std.dot(away, away), 0.00000001);
      sum = sum.add(edge.change.mul(weight));
      weights += weight;
    }
    return sum.div(std.max(weights, 0.00000001));
  };

type Pair = readonly [number, number];

/** Where the photo as displayed is in the one stored, turned by quarters. */
export function storedPlaceOf(quarterTurns: number, [x, y]: Pair): Pair {
  const angle = (quarterTurns * Math.PI) / 2;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [across, down] = [x - 0.5, y - 0.5];
  return [cos * across + sin * down + 0.5, cos * down - sin * across + 0.5];
}

/** Where a spot was painted: x and y in turns, as fractions of the photo. */
export const pathOf = ({
  x,
  y,
  path = [],
}: Pick<Spot, "x" | "y" | "path">): number[] => [
  ...[x, y],
  ...path.map((offset, i) => offset + (i % 2 === 0 ? x : y)),
];

type Piece = ReturnType<typeof piecesOf>[number];

/** A spot as a stroke of the brush, in photo heights. */
export const spotPieces = (spot: Spot, photo: Size): Piece[] =>
  piecesOf(
    {
      ...{ points: pathOf(spot), size: spot.size },
      ...{ softness: spot.fill ? FillSoftness : Softness, erase: false },
    },
    photo.width / photo.height,
  );

export interface Outline {
  readonly places: ReadonlyArray<{
    readonly at: Pair;
    readonly weight: number;
  }>;
  /** How far apart they are, at most. */
  readonly spacing: number;
}

/** A piece as where it starts and what it goes along. */
interface Line {
  readonly from: Pair;
  readonly x: number;
  readonly y: number;
  readonly length: number;
}
type Places = Outline["places"];

const lineThrough = ({ start, end }: Piece): Line => {
  const [x, y] = [end.x - start.x, end.y - start.y];
  return { from: [start.x, start.y], x, y, length: Math.hypot(x, y) };
};

/** How far a place is from a line. */
function awayFrom({ from, x, y, length }: Line, [atX, atY]: Pair): number {
  const [across, down] = [atX - from[0], atY - from[1]];
  const along = (across * x + down * y) / Math.max(length ** 2, 1e-20);
  const nearest = Math.min(Math.max(along, 0), 1);
  return Math.hypot(across - x * nearest, down - y * nearest);
}

/** Where pieces meet, and both ends. A dot is all one place. */
function jointsOf(lines: readonly Line[]): Pair[] {
  const { from, x, y, length } = lines.at(-1)!;
  const starts = lines.map((line) => line.from);
  return length > 0 ? [...starts, [from[0] + x, from[1] + y]] : starts;
}

/** Places all around a joint. */
function arcOf([x, y]: Pair, radius: number, spacing: number): Places {
  const round = Math.max(8, Math.ceil((2 * Math.PI * radius) / spacing));
  return Array.from({ length: round }, (_, i) => {
    const angle = (i * 2 * Math.PI) / round;
    return {
      at: [x + radius * Math.cos(angle), y + radius * Math.sin(angle)],
      weight: (2 * Math.PI * radius) / round,
    };
  });
}

/** Places along both sides of a line. */
function sidesOf(
  { from, x, y, length }: Line,
  radius: number,
  spacing: number,
): Places {
  const count = Math.ceil(length / spacing);
  return [1, -1].flatMap((side) =>
    Array.from({ length: count }, (_, i) => {
      const part = (i + 0.5) / count;
      return {
        at: [
          from[0] + x * part - (side * radius * y) / length,
          from[1] + y * part + (side * radius * x) / length,
        ] as const,
        weight: length / count,
      };
    }),
  );
}

/** The places around all of the pieces of a spot, and in none of them. */
export function outlineOf(pieces: readonly Piece[], radius: number): Outline {
  const lines = pieces.map(lineThrough);
  const total = lines.reduce((sum, { length }) => sum + 2 * length, 0);
  const spacing = Math.max(
    (2 * Math.PI * radius) / RoundPlaces,
    (total + 2 * Math.PI * radius) / MostPlaces,
  );
  const arcs = jointsOf(lines).flatMap((at) => arcOf(at, radius, spacing));
  const sides = lines.flatMap((line) => sidesOf(line, radius, spacing));
  // Those on another piece are in the middle of the spot.
  const isOutside = (at: Pair) =>
    lines.every((line) => awayFrom(line, at) > radius * 0.999);
  return {
    places: [...arcs, ...sides].filter(({ at }) => isOutside(at)),
    spacing,
  };
}

/** Places along a side of the box around a spot, where a lens bends it. */
const BoxSteps = 8;

/** The part of what is drawn that a spot is in, as low and high corner. */
export function boxOf(
  pieces: readonly Piece[],
  radius: number,
  framing: Framing,
  photo: Size,
): d.v4f {
  const aspect = photo.width / photo.height;
  const ends = pieces.flatMap(({ start, end }) => [start, end]);
  const sideOf = (axis: "x" | "y") => {
    const values = ends.map((end) => end[axis]);
    return [
      Math.min(...values) - radius,
      Math.max(...values) + radius,
    ] as const;
  };
  const [across, down] = [sideOf("x"), sideOf("y")];
  const { bent, ...unbent } = framing;
  const covered = {
    low: [across[0] / aspect, down[0]],
    high: [across[1] / aspect, down[1]],
  } as const;
  const { low, high } = bent
    ? shownBoxOf(bent.moves, covered, aspect)
    : covered;
  const edge = Array.from({ length: BoxSteps + 1 }, (_, i) => {
    const part = i / BoxSteps;
    const x = low[0] + (high[0] - low[0]) * part;
    const y = low[1] + (high[1] - low[1]) * part;
    return [
      [x, low[1]],
      [x, high[1]],
      [low[0], y],
      [high[0], y],
    ] as const;
  }).flat();
  const drawn = edge.map((at) => frameUvOf(unbent, at));
  const range = (axis: 0 | 1) => {
    const values = drawn.map((at) => at[axis]);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    // Between two of the steps the lens bends it a little further.
    const margin = (high - low) / 50;
    return [low - margin, high + margin] as const;
  };
  const [wide, tall] = [range(0), range(1)];
  return d.vec4f(wide[0], tall[0], wide[1], tall[1]);
}

/** A spot as the shader needs it. */
export const SpotPlaceSchema = d.struct({
  /** From the spot to its clean place, as fractions of the photo. */
  shift: d.vec2f,
  firstPiece: d.u32,
  pieces: d.u32,
  firstEdge: d.u32,
  edges: d.u32,
  /** The copy of the photo in which edge places are a pixel apart. */
  level: d.f32,
  clone: d.u32,
  /** The squares of a removed object. Another spot has none. */
  origin: d.vec2f,
  step: d.f32,
  columns: d.i32,
  rows: d.i32,
  firstCell: d.i32,
});

/** A square that covers a part of a removed object. */
export const CellSchema = d.struct({
  /** To where it is copied from, as fractions of the photo. */
  shift: d.vec2f,
  /** 0 where there is no square. */
  isThere: d.f32,
  change: d.vec3f,
});

type SpotPlace = d.Infer<typeof SpotPlaceSchema>;
type Cell = d.Infer<typeof CellSchema>;

const PhotoSchema = d.struct({
  /** From the photo as displayed to the one stored, from their middles. */
  x: d.vec2f,
  y: d.vec2f,
  aspect: d.f32,
  /** Its height at full size, in pixels. */
  height: d.f32,
});

const photoLayout = tgpu.bindGroupLayout({
  spots: { storage: d.arrayOf(SpotPlaceSchema) },
  stored: { uniform: PhotoSchema },
  photo: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
  lens: { uniform: LensSchema },
});
const compareLayout = tgpu.bindGroupLayout({
  edges: { storage: d.arrayOf(EdgeSchema), access: "mutable" },
});
const drawLayout = tgpu.bindGroupLayout({
  framing: { uniform: FramingSchema },
  boxes: { storage: d.arrayOf(d.vec4f) },
  pieces: { storage: d.arrayOf(PieceSchema) },
  edges: { storage: d.arrayOf(EdgeSchema) },
  cells: { storage: d.arrayOf(CellSchema) },
});

const storedAt = (uv: d.v2f): d.v2f => {
  "use gpu";
  const stored = photoLayout.$.stored;
  const from = uv.sub(0.5);
  return d.vec2f(std.dot(stored.x, from), std.dot(stored.y, from)).add(0.5);
};

/** The copy of the photo that `readCopy` reads: a smaller one for each step. */
const copyLevel = tgpu.privateVar(d.f32);

const readCopy = createLensReader((uv) => {
  "use gpu";
  return std.textureSampleLevel(
    photoLayout.$.photo,
    photoLayout.$.linear,
    uv,
    copyLevel.$,
  );
});

const readSource = createLensReader((uv) => {
  "use gpu";
  return std.textureSample(photoLayout.$.photo, photoLayout.$.linear, uv);
});

const CompareGroup = 64;

/** What an edge place differs by from its counterpart. */
const differenceAt = (at: d.v2f, index: number): d.v3f => {
  "use gpu";
  const spot = photoLayout.$.spots[index]!;
  const uv = at.div(d.vec2f(photoLayout.$.stored.aspect, 1));
  copyLevel.$ = spot.level;
  const lens = photoLayout.$.lens;
  const blemish = readCopy(lens, storedAt(uv));
  const clean = readCopy(lens, storedAt(uv.add(spot.shift)));
  return blemish.xyz.sub(clean.xyz);
};

export const compareEdges = tgpu.computeFn({
  workgroupSize: [CompareGroup],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  if (id.x < std.arrayLength(compareLayout.$.edges)) {
    const edge = compareLayout.$.edges[id.x]!;
    const change = differenceAt(edge.at, edge.spot);
    compareLayout.$.edges[id.x]!.change = d.vec3f(change);
  }
});

const givenLayout = tgpu.bindGroupLayout({
  edges: { storage: d.arrayOf(EdgeSchema) },
});

/** Edge places in a row of the texture that `drawDifferences` draws in. */
const EdgesAcross = 1024;

/** The same as `compareEdges`, a pixel for each place. */
const drawDifferences = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const pixel = d.vec2u(position.xy);
  const index = pixel.y * EdgesAcross + pixel.x;
  const at = givenLayout.$.edges[index]!.at;
  const spot = givenLayout.$.edges[index]!.spot;
  return d.vec4f(differenceAt(at, spot), 1);
});

const corners = tgpu.const(d.arrayOf(d.vec2f, 6), [
  d.vec2f(0, 0),
  d.vec2f(1, 0),
  d.vec2f(0, 1),
  d.vec2f(0, 1),
  d.vec2f(1, 0),
  d.vec2f(1, 1),
]);

export const spotVertex = tgpu.vertexFn({
  in: { vertex: d.builtin.vertexIndex, index: d.builtin.instanceIndex },
  out: {
    position: d.builtin.position,
    uv: d.vec2f,
    index: d.interpolate("flat", d.u32),
  },
})(({ vertex, index }) => {
  "use gpu";
  const box = drawLayout.$.boxes[index]!;
  const uv = std.mix(box.xy, box.zw, corners.$[vertex]!);
  return {
    position: d.vec4f(uv.x * 2 - 1, 1 - uv.y * 2, 0, 1),
    uv,
    index,
  };
});

const changeAt = createHealer((index) => {
  "use gpu";
  return EdgeSchema(drawLayout.$.edges[index]!);
});

/** The square at a place in the grid of a spot, or one that is not there. */
const cellAt = (spot: SpotPlace, column: number, row: number): Cell => {
  "use gpu";
  if (column < 0 || row < 0 || column >= spot.columns || row >= spot.rows) {
    return CellSchema({ shift: d.vec2f(), isThere: 0, change: d.vec3f() });
  }
  const index = spot.firstCell + row * spot.columns + column;
  return CellSchema(drawLayout.$.cells[index]!);
};

/** The squares over a place, laid over each other, and whether there are any. */
const filledAt = (spot: SpotPlace, at: d.v2f): d.v4f => {
  "use gpu";
  const aspect = d.vec2f(photoLayout.$.stored.aspect, 1);
  const place = at.mul(aspect).sub(spot.origin).div(spot.step);
  const first = std.floor(place);
  const part = place.sub(first);
  let color = d.vec3f(0);
  let shares = d.f32(0);
  for (let i = d.i32(0); i < 4; i++) {
    const right = i % 2;
    const below = d.i32(i / 2);
    const cell = cellAt(spot, d.i32(first.x) + right, d.i32(first.y) + below);
    const across = std.select(1 - part.x, part.x, right === 1);
    const down = std.select(1 - part.y, part.y, below === 1);
    const share = across * down * cell.isThere;
    if (share > 0) {
      const from = storedAt(at.add(cell.shift));
      const source = readCopy(photoLayout.$.lens, from).xyz;
      color = color.add(source.add(cell.change).mul(share));
      shares += share;
    }
  }
  const mixed = std.max(color.div(std.max(shares, 0.0001)), d.vec3f(0));
  return d.vec4f(mixed, std.step(0.0001, shares));
};

export const spotFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f, index: d.interpolate("flat", d.u32) },
  out: d.vec4f,
})(({ uv, index }) => {
  "use gpu";
  const spot = photoLayout.$.spots[index]!;
  const at = takenPointOf(placeIn(drawLayout.$.framing, uv)).uv;
  const from = storedAt(at.add(spot.shift));
  const clean = readSource(photoLayout.$.lens, from).xyz;
  // How many pixels of the photo there are for each that is drawn.
  const size = d.vec2f(photoLayout.$.stored.aspect, 1);
  const pixels = size.mul(photoLayout.$.stored.height);
  const right = std.dpdx(at).mul(pixels);
  const below = std.dpdy(at).mul(pixels);
  const drawnLevel = std.log2(std.max(std.length(right), std.length(below), 1));
  const place = at.mul(d.vec2f(photoLayout.$.stored.aspect, 1));
  let cover = d.f32(0);
  for (let i = d.u32(0); i < spot.pieces; i++) {
    const piece = drawLayout.$.pieces[spot.firstPiece + i]!;
    cover = std.max(cover, coverOf(piece, place));
  }
  let color = d.vec3f(clean);
  if (spot.columns > 0) {
    copyLevel.$ = drawnLevel;
    const filled = filledAt(spot, at);
    color = filled.xyz;
    cover *= filled.w;
  } else if (spot.clone === 0 && cover > 0) {
    const change = changeAt(spot.firstEdge, spot.edges, place);
    color = std.max(clean.add(change), d.vec3f(0));
  }
  return d.vec4f(color, cover);
});

/** What is healed, and in which photo. */
export interface Retouched {
  readonly spots: readonly Spot[];
  /** As displayed, at full size. */
  readonly photo: Size;
  readonly quarterTurns: number;
  readonly view: TgpuTextureView<d.WgslTexture2d<d.F32>>;
  readonly lens: LensCorrection | undefined;
}

/** All spots of a photo, one after the other, as the shader reads them. */
export function placeSpots(spots: readonly Spot[], photo: Size) {
  const shapes = spots.map((spot) => {
    const pieces = spotPieces(spot, photo);
    const { fill } = spot;
    const outline = fill
      ? { places: [], spacing: 0 }
      : outlineOf(pieces, spot.size);
    return { spot, pieces, outline, grid: fill ? gridOf(fill, photo) : null };
  });
  const pieces = shapes.flatMap((shape) => shape.pieces);
  const edges = shapes.flatMap(({ outline }, index) =>
    outline.places.map(({ at, weight }) => ({
      ...{ at: d.vec2f(...at), spot: index, weight },
      change: d.vec3f(),
    })),
  );
  const cells = shapes.flatMap(({ grid }) =>
    (grid?.cells ?? []).map((cell) => ({
      shift: d.vec2f(...(cell?.shift ?? [0, 0])),
      isThere: Number(cell !== null),
      change: d.vec3f(...(cell?.change ?? [0, 0, 0])),
    })),
  );
  let [firstPiece, firstEdge, firstCell] = [0, 0, 0];
  const places = shapes.map(({ spot, pieces, outline, grid }) => {
    const place = {
      shift: d.vec2f(spot.fromX - spot.x, spot.fromY - spot.y),
      ...{ firstPiece, pieces: pieces.length },
      ...{ firstEdge, edges: outline.places.length },
      level: Math.max(0, Math.log2(outline.spacing * photo.height)),
      clone: Number(spot.clone),
      origin: d.vec2f(...(grid?.origin ?? [0, 0])),
      step: spot.fill?.step ?? 1,
      ...{ columns: grid?.columns ?? 0, rows: grid?.rows ?? 0, firstCell },
    };
    firstPiece += pieces.length;
    firstEdge += outline.places.length;
    firstCell += grid?.cells.length ?? 0;
    return place;
  });
  return { shapes, places, pieces, edges, cells };
}

type Lens = TgpuBuffer<typeof LensSchema> & UniformFlag;

/** What of the spots stays on the GPU. */
function sendSpots(root: TgpuRoot, { spots, photo }: Retouched) {
  const { shapes, ...lists } = placeSpots(spots, photo);
  const places = root
    .createBuffer(d.arrayOf(SpotPlaceSchema, lists.places.length), lists.places)
    .$usage("storage");
  const pieces = root
    .createBuffer(d.arrayOf(PieceSchema, lists.pieces.length), lists.pieces)
    .$usage("storage");
  // A buffer can't be empty, and removed objects have no edges.
  const edges = root
    .createBuffer(
      d.arrayOf(EdgeSchema, Math.max(1, lists.edges.length)),
      lists.edges.length > 0 ? lists.edges : undefined,
    )
    .$usage("storage");
  const cells = root
    .createBuffer(
      d.arrayOf(CellSchema, Math.max(1, lists.cells.length)),
      lists.cells.length > 0 ? lists.cells : undefined,
    )
    .$usage("storage");
  return {
    ...{ shapes, places, pieces, edges, cells },
    given: lists.edges,
    destroy: () => [places, pieces, edges, cells].forEach((it) => it.destroy()),
  };
}

type PhotoGroup = TgpuBindGroup<(typeof photoLayout)["entries"]>;
type Sent = Pick<ReturnType<typeof sendSpots>, "edges" | "given">;
/** Fills in the change at each place of the edges that were sent. */
type Compare = (photo: PhotoGroup, sent: Sent) => void;

function createCompare(root: TgpuRoot): Compare {
  const pipeline = root.createComputePipeline({ compute: compareEdges });
  return (photo, { edges, given }) =>
    pipeline
      .with(photo)
      .with(root.createBindGroup(compareLayout, { edges }))
      .dispatchWorkgroups(Math.ceil(given.length / CompareGroup));
}

/** With WebGL, where a shader can't write in a list: they come back first. */
function createGlCompare(root: TgpuRoot): Compare {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: drawDifferences,
    targets: { format: "rgba32float" },
  });
  return (photo, { edges, given }) => {
    const width = Math.min(given.length, EdgesAcross);
    const height = Math.ceil(given.length / EdgesAcross);
    const texture = root
      .createTexture({ size: [width, height], format: "rgba32float" })
      .$usage("render");
    pipeline
      .with(photo)
      .with(root.createBindGroup(givenLayout, { edges }))
      .withColorAttachment({ view: texture })
      .draw(3);
    const read = readFloats(root, { texture, width, height });
    texture.destroy();
    const changeOf = (i: number) =>
      d.vec3f(read[i * 4]!, read[i * 4 + 1]!, read[i * 4 + 2]!);
    edges.write(given.map((edge, i) => ({ ...edge, change: changeOf(i) })));
  };
}

/** Compares the edges, which only changes with the spots or the photo. */
function createComparing(root: TgpuRoot) {
  const compare = glOf(root) ? createGlCompare(root) : createCompare(root);
  const stored = root.createBuffer(PhotoSchema).$usage("uniform");
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const prepare = (wanted: Retouched, lens: Lens) => {
    const { places, ...sent } = sendSpots(root, wanted);
    const photoGroup = root.createBindGroup(photoLayout, {
      ...{ spots: places, stored, photo: wanted.view, linear, lens },
    });
    if (sent.given.length > 0) compare(photoGroup, sent);
    return { ...sent, photoGroup };
  };
  let last: { of: Retouched; prepared: ReturnType<typeof prepare> } | undefined;

  return (wanted: Retouched, lens: Lens) => {
    stored.write(storedAs(wanted));
    const isSame =
      last?.of.view === wanted.view &&
      Equal.equals(last.of.spots, wanted.spots) &&
      Equal.equals(last.of.lens, wanted.lens);
    if (!last || !isSame) {
      last?.prepared.destroy();
      last = { of: wanted, prepared: prepare(wanted, lens) };
    }
    return last.prepared;
  };
}

/** Where one step across or down the photo goes in the one stored. */
function storedAs({
  photo,
  quarterTurns,
}: Retouched): d.InferInput<typeof PhotoSchema> {
  const [acrossX, acrossY] = storedPlaceOf(quarterTurns, [1.5, 0.5]);
  const [downX, downY] = storedPlaceOf(quarterTurns, [0.5, 1.5]);
  return {
    x: d.vec2f(acrossX - 0.5, downX - 0.5),
    y: d.vec2f(acrossY - 0.5, downY - 0.5),
    aspect: photo.width / photo.height,
    height: photo.height,
  };
}

const spotPipeline = (root: TgpuRoot) =>
  root.createRenderPipeline({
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

/** Draws the spots over the photo, before its overlays. */
export function createRetouchStage(root: TgpuRoot, reshape: ReshapeStage) {
  const pipeline = spotPipeline(root);
  const prepared = createComparing(root);
  const framingBuffer = root.createBuffer(FramingSchema).$usage("uniform");
  return (
    image: WorkingTexture,
    wanted: Retouched,
    framing: Framing,
    lens: Lens,
  ) => {
    const { spots, photo } = wanted;
    if (spots.length === 0) return;
    framingBuffer.write(toShaderFraming(framing, photo, framing.size.width));
    const { shapes, pieces, edges, cells, photoGroup } = prepared(wanted, lens);
    const boxes = root
      .createBuffer(
        d.arrayOf(d.vec4f, shapes.length),
        shapes.map((shape) =>
          boxOf(shape.pieces, shape.spot.size, framing, photo),
        ),
      )
      .$usage("storage");
    pipeline
      .with(photoGroup)
      .with(reshape.group())
      .with(
        root.createBindGroup(drawLayout, {
          ...{ framing: framingBuffer, boxes, pieces, edges, cells },
        }),
      )
      .withColorAttachment({ view: image, loadOp: "load", storeOp: "store" })
      .draw(6, shapes.length);
    boxes.destroy();
  };
}
