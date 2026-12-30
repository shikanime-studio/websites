import type { TgpuRoot } from "typegpu";
import type { ReshapeStroke } from "../graph/overlay";
import type { Point } from "../plugin";
import type { Size } from "./framing";
import { Equal } from "effect";
import tgpu, { d, std } from "typegpu";
import { PointSchema } from "../plugin";

/**
 * Bends a photo by hand: strokes push what is under them along, or make it
 * larger or smaller. A stroke is many small moves, each of which bends a circle
 * so little that no two places meet. So however many follow each other, every
 * place of the photo is still there, once, and can be found back.
 *
 * Places here are as those of masks are in the photo as it was taken, before the
 * strokes: `takenPlaceOf` goes from what is shown to that. The strokes are
 * painted on what is shown, each on what the ones before it made.
 */

type Pair = readonly [number, number];

/** Bends the circle around a place. All but the place are in photo heights. */
export interface Move {
  /** Its middle, as a fraction of the photo. */
  readonly at: Pair;
  readonly radius: number;
  /** How far the middle is pushed. */
  readonly by: Pair;
  /** How much larger what is there gets, or smaller below zero. */
  readonly growth: number;
}

/** The longest push of one move, and how far apart those that grow are. */
const PushStep = 1 / 8;
const GrowStep = 1 / 4;
/** How much a move makes things larger, at full strength. */
const Growth = 0.055;
/** A place that is held still or tapped once is grown as often as along a line. */
const Taps = 4;

/** Fades out from the middle to the edge of a circle, without a corner. */
const fade = (away: number): number => (away >= 1 ? 0 : (1 - away * away) ** 2);

/** Nothing on an edge of the photo leaves it: from there on, more and more can. */
const hold = (place: number, reach: number): number => {
  const near = Math.min(Math.max(Math.min(place, 1 - place) / reach, 0), 1);
  return near * near * (3 - 2 * near);
};

/** Two numbers that are written over each time: there are millions of them. */
type Scratch = Float64Array;

/** Where a move takes what it shows at a place from, written into `source`. */
function writeSource(
  { at, radius, by, growth }: Move,
  x: number,
  y: number,
  aspect: number,
  source: Scratch,
): void {
  const across = (x - at[0]) * aspect;
  const down = y - at[1];
  const share = fade(Math.sqrt(across * across + down * down) / radius);
  source[0] = x;
  source[1] = y;
  if (share === 0) return;
  const wide = radius / aspect;
  source[0] -= ((by[0] + growth * across) / aspect) * share * hold(x, wide);
  source[1] -= (by[1] + growth * down) * share * hold(y, radius);
}

/** Where a move takes what it shows at a place from. */
export function sourceOf(move: Move, [x, y]: Pair, aspect: number): Pair {
  const source = new Float64Array(2);
  writeSource(move, x, y, aspect, source);
  return [source[0]!, source[1]!];
}

/** The place that `sourceOf` takes to this one. */
function targetOf(move: Move, source: Pair, aspect: number): Pair {
  let place = source;
  // Every round is nearer by a part of what is left, as moves are small. What is
  // left at the end adds up over hundreds of moves, so it goes on until none is.
  for (let i = 0; i < 120; i++) {
    const [x, y] = sourceOf(move, place, aspect);
    const next = [place[0] + source[0] - x, place[1] + source[1] - y] as const;
    const off = Math.hypot(next[0] - place[0], next[1] - place[1]);
    place = next;
    if (off < 1e-15) break;
  }
  return place;
}

/** The places a stroke goes through, no further apart than this. */
function along(points: readonly number[], aspect: number, most: number) {
  const places: Pair[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const to = [points[i]!, points[i + 1]!] as const;
    const from = places.at(-1) ?? to;
    const far = Math.hypot((to[0] - from[0]) * aspect, to[1] - from[1]);
    const count = Math.max(1, Math.ceil(far / most));
    for (let step = 1; step <= count; step++) {
      const part = step / count;
      places.push([
        from[0] + (to[0] - from[0]) * part,
        from[1] + (to[1] - from[1]) * part,
      ]);
    }
  }
  return places;
}

/** The moves of a stroke, from the first to the last. */
export function movesOfStroke(
  { kind, size: radius, strength, points }: ReshapeStroke,
  { width, height }: Size,
): Move[] {
  const aspect = width / height;
  if (kind === "push") {
    const places = along(points, aspect, radius * PushStep);
    return places.slice(1).map((at, i) => {
      const from = places[i]!;
      const by = [
        (at[0] - from[0]) * aspect * strength,
        (at[1] - from[1]) * strength,
      ] as const;
      return { at, radius, by, growth: 0 };
    });
  }
  const growth = (kind === "grow" ? 1 : -1) * Growth * strength;
  const places = along(points, aspect, radius * GrowStep);
  return places.flatMap((at, i): Move[] => {
    const move: Move = { at, radius, by: [0, 0], growth };
    return i === 0 ? Array.from<Move>({ length: Taps }).fill(move) : [move];
  });
}

/** Pushes a circle from its middle to another place. */
export function pushMoves(
  from: Pair,
  to: Pair,
  radius: number,
  aspect: number,
): Move[] {
  const places = along([...from, ...to], aspect, radius * PushStep);
  return places.slice(1).map((at, i) => {
    const last = places[i]!;
    const by = [(at[0] - last[0]) * aspect, at[1] - last[1]] as const;
    return { at, radius, by, growth: 0 };
  });
}

/**
 * Pushes two places on both sides of something. One before the other would leave
 * it lopsided, so the right is done between two halves of the left.
 */
export function pushBothMoves(
  [left, right]: readonly [Pair, Pair],
  [leftTo, rightTo]: readonly [Pair, Pair],
  radius: number,
  aspect: number,
): Move[] {
  const halfway = [
    (left[0] + leftTo[0]) / 2,
    (left[1] + leftTo[1]) / 2,
  ] as const;
  return [
    ...pushMoves(left, halfway, radius, aspect),
    ...pushMoves(right, rightTo, radius, aspect),
    ...pushMoves(halfway, leftTo, radius, aspect),
  ];
}

/** Makes the middle of a circle this much larger, or smaller below zero. */
export function growMoves(at: Pair, growth: number, radius: number): Move[] {
  const count = Math.ceil(Math.abs(growth) / Growth);
  const move: Move = { at, radius, by: [0, 0], growth: growth / count };
  return Array.from<Move>({ length: count }).fill(move);
}

/** What a stroke does, for as long as someone has it. */
const known = new WeakMap<ReshapeStroke, { of: number; moves: Move[] }>();

/** The moves of all strokes, from the first to the last. */
export const movesOf = (
  strokes: readonly ReshapeStroke[],
  photo: Size,
): readonly Move[] =>
  strokes.flatMap((stroke) => {
    const aspect = photo.width / photo.height;
    const before = known.get(stroke);
    if (before?.of === aspect) return before.moves;
    const moves = movesOfStroke(stroke, photo);
    known.set(stroke, { of: aspect, moves });
    return moves;
  });

/** Where in the photo as it was taken a place of the bent one is. */
export const takenPlaceOf = (
  moves: readonly Move[],
  place: Pair,
  aspect: number,
): Pair => moves.reduceRight((at, move) => sourceOf(move, at, aspect), place);

/** Where a place of the photo as it was taken is shown in the bent one. */
export const shownPlaceOf = (
  moves: readonly Move[],
  place: Pair,
  aspect: number,
): Pair => moves.reduce((at, move) => targetOf(move, at, aspect), place);

interface Box {
  readonly low: Pair;
  readonly high: Pair;
}

/** A box, in fractions of the photo, that holds all of this one once bent. */
export const shownBoxOf = (
  moves: readonly Move[],
  box: Box,
  aspect: number,
): Box =>
  moves.reduce(({ low, high }, { at, radius, by, growth }) => {
    const wide = radius / aspect;
    const isApart =
      at[0] + wide < low[0] ||
      at[0] - wide > high[0] ||
      at[1] + radius < low[1] ||
      at[1] - radius > high[1];
    if (isApart) return { low, high };
    const most = Math.hypot(...by) + Math.abs(growth) * radius;
    return {
      low: [low[0] - most / aspect, low[1] - most],
      high: [high[0] + most / aspect, high[1] + most],
    };
  }, box);

/** Places along the longest side of the photo of which the way is kept. */
const LongestSide = 512;

/**
 * The way from each of many places to the one it shows, as fractions of the
 * photo: across and down in turns, row by row, with some on every edge.
 */
export interface MoveField extends Size {
  readonly ways: Float32Array<ArrayBuffer>;
}

/** The way from a place, between those of a field, added to `place`. */
function addWay({ width, height, ways }: MoveField, place: Scratch): void {
  const across = Math.min(Math.max(place[0]!, 0), 1) * (width - 1);
  const down = Math.min(Math.max(place[1]!, 0), 1) * (height - 1);
  const left = Math.min(Math.floor(across), width - 2);
  const top = Math.min(Math.floor(down), height - 2);
  const [right, below] = [across - left, down - top];
  const above = (top * width + left) * 2;
  const under = above + width * 2;
  for (let axis = 0; axis < 2; axis++) {
    const first = ways[above + axis]!;
    const second = ways[under + axis]!;
    const high = first + (ways[above + 2 + axis]! - first) * right;
    const low = second + (ways[under + 2 + axis]! - second) * right;
    place[axis]! += high + (low - high) * below;
  }
}

/** Every place of a photo, unmoved. */
export function emptyField({ width, height }: Size): MoveField {
  const longest = Math.max(width, height);
  const cells = (side: number) =>
    Math.max(2, Math.round((side / longest) * LongestSide));
  const size = { width: cells(width), height: cells(height) };
  return { ...size, ways: new Float32Array(size.width * size.height * 2) };
}

/** The field after these moves too. The one before stays as it was. */
export function addMoves(
  before: MoveField,
  moves: readonly Move[],
  aspect: number,
): MoveField {
  if (moves.length === 0) return before;
  const { width, height } = before;
  const field = { width, height, ways: before.ways.slice() };
  const changed = new Float32Array(field.ways.length);
  const source = new Float64Array(2);
  for (const move of moves) {
    const { at, radius } = move;
    const range = (middle: number, reach: number, count: number) =>
      [
        Math.max(0, Math.ceil((middle - reach) * (count - 1))),
        Math.min(count - 1, Math.floor((middle + reach) * (count - 1))),
      ] as const;
    const [left, right] = range(at[0], radius / aspect, width);
    const [top, bottom] = range(at[1], radius, height);
    if (left > right) continue;
    // Each reads what its neighbors were, so all are written afterwards.
    for (let row = top; row <= bottom; row++) {
      const y = row / (height - 1);
      for (let column = left; column <= right; column++) {
        const x = column / (width - 1);
        writeSource(move, x, y, aspect, source);
        addWay(field, source);
        const index = (row * width + column) * 2;
        changed[index] = source[0]! - x;
        changed[index + 1] = source[1]! - y;
      }
    }
    for (let row = top; row <= bottom; row++) {
      const start = (row * width + left) * 2;
      const end = (row * width + right + 1) * 2;
      field.ways.set(changed.subarray(start, end), start);
    }
  }
  return field;
}

/** Moves to make a field of. */
export interface Bends {
  readonly moves: readonly Move[];
  /** How many of them are there before the last stroke, which may go on. */
  readonly settled: number;
}

/** A field, and what it was made with. */
interface Made {
  readonly moves: readonly Move[];
  readonly field: MoveField;
}

const isSame = (a: Move, b: Move | undefined) =>
  b !== undefined &&
  a.at[0] === b.at[0] &&
  a.at[1] === b.at[1] &&
  a.radius === b.radius &&
  a.by[0] === b.by[0] &&
  a.by[1] === b.by[1] &&
  a.growth === b.growth;

/**
 * Makes the field of what bends a photo. A stroke that goes on adds moves to
 * those it had, so only the new ones are worked out. The field without the last
 * stroke is kept too, for when that one is undone.
 */
export function createFieldMaker() {
  let aspect = 0;
  let kept: readonly Made[] = [];
  return ({ moves: all, settled }: Bends, photo: Size): MoveField => {
    if (aspect !== photo.width / photo.height) {
      aspect = photo.width / photo.height;
      kept = [];
    }
    const after = (moves: readonly Move[]): Made => {
      const start = kept
        .filter((made) => made.moves.every((move, i) => isSame(move, moves[i])))
        .reduce<Made>(
          (most, made) => (made.moves.length > most.moves.length ? made : most),
          { moves: [], field: emptyField(photo) },
        );
      const rest = moves.slice(start.moves.length);
      return { moves, field: addMoves(start.field, rest, aspect) };
    };
    const before = after(all.slice(0, settled));
    kept = [before, ...kept];
    const now = after(all);
    kept = [before, now];
    return now.field;
  };
}

export const reshapeLayout = tgpu.bindGroupLayout({
  /** The places across and down, or none when nothing is bent. */
  cells: { uniform: d.vec2u },
  ways: { storage: d.arrayOf(d.vec2f) },
});

/** As `wayAt`, in a shader. `wayOf` has the way of each place by number. */
export const createWayReader =
  (wayOf: (index: number) => d.v2f) =>
  (uv: d.v2f, cells: d.v2u): d.v2f => {
    "use gpu";
    if (cells.x === 0) {
      return d.vec2f(0);
    }
    const at = std.saturate(uv).mul(d.vec2f(cells.sub(1)));
    const from = std.min(std.floor(at), d.vec2f(cells.sub(2)));
    const part = at.sub(from);
    const first = d.u32(from.y) * cells.x + d.u32(from.x);
    const above = std.mix(wayOf(first), wayOf(first + 1), part.x);
    const next = first + cells.x;
    const below = std.mix(wayOf(next), wayOf(next + 1), part.x);
    return std.mix(above, below, part.y);
  };

const readWay = createWayReader((index) => {
  "use gpu";
  return d.vec2f(reshapeLayout.$.ways[index]!);
});

/** Where in the photo as it was taken a point of the bent one is. */
export const takenPointOf = (point: Point): Point => {
  "use gpu";
  return PointSchema({
    uv: point.uv.add(readWay(point.uv, reshapeLayout.$.cells)),
    inFrame: point.inFrame,
    size: point.size,
  });
};

/** The bend of the photo that is drawn, kept for the next time. */
export function createReshapeStage(root: TgpuRoot) {
  const makeField = createFieldMaker();
  const cells = root.createBuffer(d.vec2u).$usage("uniform");
  const newWays = (count: number) =>
    root.createBuffer(d.arrayOf(d.vec2f, count)).$usage("storage");
  let count = 1;
  let ways = newWays(count);
  const bind = () => root.createBindGroup(reshapeLayout, { cells, ways });
  let group = bind();
  let last: { bends: Bends | undefined; photo: Size } | null = null;

  const update = (bends: Bends | undefined, photo: Size) => {
    const { width, height } = photo;
    const wanted = { bends, photo: { width, height } };
    if (Equal.equals(last, wanted)) return;
    last = wanted;
    if (!bends) {
      cells.write(d.vec2u(0));
      return;
    }
    const field = makeField(bends, wanted.photo);
    if (field.width * field.height !== count) {
      ways.destroy();
      count = field.width * field.height;
      ways = newWays(count);
      group = bind();
    }
    cells.write(d.vec2u(field.width, field.height));
    ways.write(field.ways.buffer);
  };
  return {
    /** Bend what is drawn from now on. */
    update,
    /** What `takenPointOf` reads. */
    group: () => group,
  };
}
export type ReshapeStage = ReturnType<typeof createReshapeStage>;
