import type { Place } from "../find/faces";
import type { HandPoints, Palm } from "../find/hands";

/** What the numbers of the two models of hands mean. */

/** Pixels of a picture for each model, along each of its sides. */
export const PalmSide = 192;
export const HandSide = 224;

/** Cells of the grids that palms are told in, and how many guesses each has. */
const Grids = [
  { cells: 24, guesses: 2 },
  { cells: 12, guesses: 6 },
] as const;
/** Of each guess: its middle, its size, and seven places of it. */
export const NumbersOfPalm = 18;
const Wrist = 4;
const Knuckle = 8;
/** What is less sure is no palm. */
const Sure = 0.5;
/** Nearer than so much of their size, two guesses are about the same palm. */
const Same = 0.5;

/** The middles of the cells, in the order that the model goes through them. */
export const PalmCells: readonly Place[] = Grids.flatMap(({ cells, guesses }) =>
  Array.from({ length: cells * cells * guesses }, (_, index): Place => {
    const cell = Math.floor(index / guesses);
    return [
      ((cell % cells) + 0.5) / cells,
      (Math.floor(cell / cells) + 0.5) / cells,
    ];
  }),
);

const shareOf = (level: number) => 1 / (1 + Math.exp(-level));

/** The palms in a picture, the surest first, each of them once. */
export function toPalms(
  numbers: ArrayLike<number>,
  sure: ArrayLike<number>,
): readonly Palm[] {
  const palmOf = ([x, y]: Place, guess: number): Palm => {
    const at = (which: number): Place => [
      x + numbers[guess * NumbersOfPalm + which]! / PalmSide,
      y + numbers[guess * NumbersOfPalm + which + 1]! / PalmSide,
    ];
    return {
      score: shareOf(sure[guess]!),
      middle: at(0),
      side: numbers[guess * NumbersOfPalm + 2]! / PalmSide,
      ...{ wrist: at(Wrist), knuckle: at(Knuckle) },
    };
  };
  return PalmCells.map(palmOf)
    .filter(({ score, side }) => score >= Sure && side > 0)
    .sort((a, b) => b.score - a.score)
    .reduce<Palm[]>((kept, palm) => {
      const isKnown = kept.some(
        ({ middle: [x, y], side }) =>
          Math.hypot(x - palm.middle[0], y - palm.middle[1]) <
          Math.max(side, palm.side) * Same,
      );
      return isKnown ? kept : [...kept, palm];
    }, []);
}

export const HandPointCount = 21;

/** Three numbers for each point, and as shares whether it is a hand, and right. */
export function toHandPoints(
  numbers: ArrayLike<number>,
  sure: ArrayLike<number>,
  right: ArrayLike<number>,
): HandPoints {
  const points = Array.from({ length: HandPointCount }, (_, i): Place => [
    numbers[i * 3]! / HandSide,
    numbers[i * 3 + 1]! / HandSide,
  ]);
  const isWhole = points.every((point) => point.every(Number.isFinite));
  return {
    ...{ points, score: isWhole ? (sure[0] ?? 0) : 0 },
    isRight: (right[0] ?? 0) > 0.5,
  };
}
