import type { Size } from "@shikanime-studio/images";
import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Point } from "../photos/zoom";
import type { PlacedShape } from "./retouch";
import { PhotoParts } from "@shikanime-studio/images/people";
import { shapeOf } from "./retouch";

/** People behind those the photo is of, and strokes of a brush over them. */

/** Someone who is smaller than this, next to the largest, is not who it is of. */
const Smaller = 1 / 3;
/** How much of a cell is of someone, from which it is covered with them. */
const LeastOfThem = 0.15;
/** The radius of the brush, by how tall someone is, and at the least in cells. */
const Brush = 1 / 50;
const LeastBrush = 1.5;
/** From one line of the brush to the next, in radii: they overlap. */
const Lines = 1.4;
/** How far a line stays from who is kept, in radii, also on its way down. */
const Away = 1.25;
/** By how tall someone is: gaps this wide are theirs, as between their legs. */
const Gap = 1 / 6;
/** By how tall someone is, how far below them their shadow is. */
const Shadow = 1 / 25;
/** Pieces of someone that are less of them than this are left alone. */
const LeastPiece = 0.01;

type People = Pick<
  FoundPeople,
  "width" | "height" | "count" | "people" | "parts"
>;

/** For each place whose it is, or `null` for the backdrop. */
function ownersOf({ width, height, people, parts }: People) {
  const backdrop = PhotoParts.indexOf("backdrop") * width * height;
  return Array.from({ length: width * height }, (_, at) =>
    1 - parts[backdrop + at]! / 255 >= LeastOfThem ? people[at]! : null,
  );
}
type Owners = ReturnType<typeof ownersOf>;

/** By number, everyone who is much smaller than the largest in the photo. */
function smallOf(count: number, owners: Owners): number[] {
  const sizes = Array.from({ length: count }, () => 0);
  for (const owner of owners) {
    if (owner !== null) sizes[owner] = (sizes[owner] ?? 0) + 1;
  }
  const largest = Math.max(0, ...sizes);
  return sizes.flatMap((size, person) =>
    size > 0 && size < largest * Smaller ? [person] : [],
  );
}

/** A part of a line, from its first cell to its last. */
interface Run {
  readonly line: number;
  readonly first: number;
  readonly last: number;
}

/** What is joined up in a row of cells. */
function runsIn(cells: readonly boolean[], line: number): Run[] {
  const runs: Run[] = [];
  let first = -1;
  [...cells, false].forEach((isIn, at) => {
    if (isIn && first < 0) first = at;
    if (!isIn && first >= 0) {
      runs.push({ line, first, last: at - 1 });
      first = -1;
    }
  });
  return runs;
}

interface Cover {
  /** How many cells there are in a row. */
  readonly width: number;
  readonly height: number;
  readonly isTheirs: (at: number) => boolean;
  readonly isKept: (at: number) => boolean;
}

/** The first row of someone, and the one after the last. */
function rowsOf({ width, height, isTheirs }: Cover) {
  const rows = Array.from({ length: height }, (_, row) => row).filter((row) =>
    Array.from({ length: width }).some((_, x) => isTheirs(row * width + x)),
  );
  return { top: rows[0] ?? 0, bottom: (rows.at(-1) ?? -1) + 1 };
}

/** A line of the brush, in cells. */
interface Line {
  readonly middle: number;
  /** Where it is seen what is theirs: higher up, for their shadow. */
  readonly seen: number;
  /** How far from the middle something of them has to be. */
  readonly half: number;
  readonly brush: number;
  readonly gap: number;
}

/** The same runs, without the gaps in between that are no wider than this. */
const joined = (runs: readonly Run[], most: number): Run[] =>
  runs.reduce<Run[]>((all, run) => {
    const last = all.at(-1);
    if (!last || run.first - last.last > most) return [...all, run];
    return [...all.slice(0, -1), { ...last, last: run.last }];
  }, []);

/** Which cells of a line the brush goes over: theirs, and near nobody else. */
function lineOver(
  { width, height, isTheirs, isKept }: Cover,
  { middle, seen, half, brush, gap }: Line,
): boolean[] {
  const theirs = Array.from({ length: width }, () => false);
  const reach = brush * Away + 0.5;
  const clear = Array.from({ length: width }, () => true);
  const from = Math.max(0, Math.floor(Math.min(seen, middle - reach)));
  const to = Math.min(height, Math.ceil(middle + reach));
  for (let row = from; row < to; row++) {
    const down = Math.abs(row + 0.5 - middle);
    const aside = Math.sqrt(Math.max(reach ** 2 - down ** 2, 0));
    for (let x = 0; x < width; x++) {
      const at = row * width + x;
      if (Math.abs(row + 0.5 - seen) <= half && isTheirs(at)) theirs[x] = true;
      if (!isKept(at) || down > reach) continue;
      clear.fill(false, Math.max(0, Math.ceil(x - aside)), x + aside + 1);
    }
  }
  const runs = joined(runsIn(theirs, 0), gap);
  return clear.map(
    (isClear, x) =>
      isClear && runs.some(({ first, last }) => x >= first && x <= last),
  );
}

/** What is reached from a run, each from the one before it. */
interface Branch {
  readonly run: Run;
  readonly branches: Branch[];
  /** How many cells there are in it. */
  size: number;
}

const isNext = (a: Run, b: Run) =>
  Math.abs(a.line - b.line) === 1 && a.first <= b.last && b.first <= a.last;

/** Runs that touch, as trees. */
function treesOf(runs: readonly Run[]): Branch[] {
  const left = new Set(runs);
  const branchOf = (run: Run): Branch => ({
    ...{ run, branches: [], size: run.last - run.first + 1 },
  });
  return runs.flatMap((first) => {
    if (!left.delete(first)) return [];
    const reached = [branchOf(first)];
    // It grows while it is gone through, so the nearest come first.
    for (const branch of reached) {
      for (const run of left) {
        if (!isNext(branch.run, run)) continue;
        left.delete(run);
        const next = branchOf(run);
        branch.branches.push(next);
        reached.push(next);
      }
    }
    for (const branch of [...reached].reverse()) {
      branch.size += branch.branches.reduce((sum, { size }) => sum + size, 0);
    }
    return [reached[0]!];
  });
}

type Place = readonly [across: number, line: number];

/**
 * A way over all of a tree without lifting the brush. It goes back over what it
 * has covered, but for the largest branch, with which it ends.
 */
function wayOver({ run, branches }: Branch, from: number): Place[] {
  const at = (across: number): Place => [across, run.line];
  const [near, far] =
    Math.abs(from - run.first) < Math.abs(from - run.last)
      ? [run.first, run.last]
      : [run.last, run.first];
  const into = (branch: Branch, across: number) => {
    const first = Math.max(run.first, branch.run.first);
    const last = Math.min(run.last, branch.run.last);
    const down = Math.min(Math.max(across, first), last);
    return [at(down), ...wayOver(branch, down)];
  };
  const sorted = [...branches].sort((a, b) => a.size - b.size);
  const longest = sorted.pop();
  const others = sorted.flatMap((branch) => {
    const way = into(branch, near);
    return [...way, ...[...way].reverse()];
  });
  return [
    ...[at(from), at(near), ...others, at(far)],
    ...(longest ? into(longest, far) : []),
  ];
}

/** Strokes over what is theirs, as few as it has pieces, and off what is kept. */
export function strokesOver(cover: Cover, photo: Size): PlacedShape[] {
  const { width, height } = cover;
  const { top, bottom } = rowsOf(cover);
  const tall = bottom - top;
  const brush = Math.max(tall * Brush, LeastBrush);
  const step = Math.max(1, Math.floor(brush * Lines));
  const middleOf = (line: number) => top + (line + 0.5) * step;
  const last = Math.ceil(tall / step) - 1;
  const lines = Math.ceil((tall * (1 + Shadow)) / step);
  const runs = Array.from({ length: lines }, (_, line) => {
    const [middle, seen] = [middleOf(line), middleOf(Math.min(line, last))];
    const drawn = { middle, seen, half: step / 2, brush, gap: tall * Gap };
    return middle > height ? [] : runsIn(lineOver(cover, drawn), line);
  }).flat();
  const trees = treesOf(runs);
  const all = trees.reduce((sum, { size }) => sum + size, 0);
  const placeOf = ([across, line]: Place): Point => ({
    x: (across + 0.5) / width,
    y: middleOf(line) / height,
  });
  return trees
    .filter(({ size }) => size >= all * LeastPiece)
    .flatMap((tree) => {
      const [first, ...others] = wayOver(tree, tree.run.first).map(placeOf);
      return first ? [shapeOf([first, ...others], brush / height, photo)] : [];
    });
}

/** Someone to remove, and what of others is not to be copied over them. */
export interface Bystander {
  readonly shapes: readonly PlacedShape[];
  readonly others: readonly PlacedShape[];
}

/** Everyone in the background, with strokes over them that touch nobody else. */
export function bystandersIn(found: People, photo: Size): Bystander[] {
  const { width, height, count } = found;
  const owners = ownersOf(found);
  const small = smallOf(count, owners);
  const over = (isTheirs: Cover["isTheirs"], isKept: Cover["isKept"]) =>
    strokesOver({ width, height, isTheirs, isKept }, photo);
  const isKept = (at: number) => {
    const owner = owners[at]!;
    return owner !== null && !small.includes(owner);
  };
  const shapesOf = (person: number, kept: Cover["isKept"]) =>
    over((at) => owners[at] === person, kept);
  if (small.length === 0) return [];
  const others = Array.from({ length: count }, (_, person) =>
    shapesOf(person, () => false),
  );
  return small.map((person) => ({
    shapes: shapesOf(person, isKept),
    others: others.flatMap((shapes, other) => (other === person ? [] : shapes)),
  }));
}
