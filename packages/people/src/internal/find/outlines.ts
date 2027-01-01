import type { Face, FacePart, Outline } from "@shikanime-studio/images/people";
import type { Place } from "./faces";
import { clip } from "./clip";

/**
 * Which points of a face are around what. They are those of MediaPipe's canonical
 * face, in the order one goes around: `left` is what is left in the photo.
 */

type Line = readonly number[];

/** The sides of an iris: to the right, on top, to the left and below. */
type Iris = readonly [right: number, top: number, left: number, bottom: number];

interface Eye {
  readonly upper: Line;
  readonly lower: Line;
  readonly crease: Line;
  readonly below: Line;
  readonly cheekbone: Line;
  readonly iris: Iris;
}

const Eyes: { readonly left: Eye; readonly right: Eye } = {
  left: {
    upper: [33, 246, 161, 160, 159, 158, 157, 173, 133],
    lower: [33, 7, 163, 144, 145, 153, 154, 155, 133],
    crease: [113, 225, 224, 223, 222, 221],
    below: [25, 110, 24, 23, 22, 26, 112],
    cheekbone: [31, 228, 229, 230, 231, 232],
    iris: [469, 470, 471, 472],
  },
  right: {
    upper: [263, 466, 388, 387, 386, 385, 384, 398, 362],
    lower: [263, 249, 390, 373, 374, 380, 381, 382, 362],
    crease: [342, 445, 444, 443, 442, 441],
    below: [255, 339, 254, 253, 252, 256, 341],
    cheekbone: [261, 448, 449, 450, 451, 452],
    iris: [474, 475, 476, 477],
  },
};

/** Over the forehead, from one temple to the other. */
const Forehead: Line = [
  ...[162, 21, 54, 103, 67, 109],
  10,
  ...[338, 297, 332, 284, 251, 389],
];

const Mouth = {
  outer: [
    ...[61, 146, 91, 181, 84, 17, 314, 405, 321, 375],
    ...[291, 409, 270, 269, 267, 0, 37, 39, 40, 185],
  ],
  inner: [
    ...[78, 95, 88, 178, 87, 14, 317, 402, 318, 324],
    ...[308, 415, 310, 311, 312, 13, 82, 81, 80, 191],
  ],
};

/** The points of a face, and how long its own unit of length is. */
interface Drawn {
  readonly places: readonly Place[];
  /** The distance between the eyes, or more for someone in profile. */
  readonly unit: number;
}

interface Shape {
  readonly part: FacePart;
  /** How far it fades out, in units. */
  readonly soft: number;
  /** Its lines. There are none when it does not show, as in a closed eye. */
  readonly loops: (face: Drawn) => ReadonlyArray<readonly Place[]>;
}

/** Lines through these points. */
const through =
  (...lines: readonly Line[]): Shape["loops"] =>
  ({ places }) =>
    lines.map((line) => line.map((index) => places[index]!));

/** From the first line along the second, and back along it. */
const between = <A>(there: readonly A[], back: readonly A[]): readonly A[] => [
  ...there,
  ...[...back].reverse(),
];

const middleOf = (a: Place, b: Place): Place => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

/** So many corners stand for a round iris. */
const IrisCorners = 16;

/** The iris, as far as the lids let it show. */
function irisOf(eye: Line, [right, top, left, bottom]: Iris): Shape["loops"] {
  return ({ places }) => {
    const [a, b] = [places[right]!, places[left]!];
    const [c, d] = [places[top]!, places[bottom]!];
    const [x, y] = middleOf(a, b);
    const round = Array.from({ length: IrisCorners }, (_, index): Place => {
      const turn = (index / IrisCorners) * 2 * Math.PI;
      const [cos, sin] = [Math.cos(turn) / 2, Math.sin(turn) / 2];
      return [
        x + (a[0] - b[0]) * cos + (c[0] - d[0]) * sin,
        y + (a[1] - b[1]) * cos + (c[1] - d[1]) * sin,
      ];
    });
    const shown = clip(
      eye.map((index) => places[index]!),
      round,
    );
    return shown.length < 3 ? [] : [shown];
  };
}

/** How thick a line along the lashes is at the outer corner, and at the inner. */
const LineThick = { outer: 0.035, inner: 0.012 };
/** How far it goes over the lashes, and beyond the outer corner. */
const LineOver = 0.01;
const LineBeyond = 0.03;

/** Along the upper lashes, from the outer corner, and a little beyond it. */
function lashLineOf({ upper, crease }: Eye): Shape["loops"] {
  return ({ places, unit }) => {
    const line = upper.map((index) => places[index]!);
    const [outer, inner] = [line[0]!, line.at(-1)!];
    const long = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);
    if (long === 0) return [];
    const out: Place = [
      (outer[0] - inner[0]) / long,
      (outer[1] - inner[1]) / long,
    ];
    // Across the eye, to the side where the crease of the lid is.
    const fold = places[crease[Math.floor(crease.length / 2)]!]!;
    const [x, y] = middleOf(outer, inner);
    const isUp = (fold[0] - x) * -out[1] + (fold[1] - y) * out[0] > 0;
    const up: Place = isUp ? [-out[1], out[0]] : [out[1], -out[0]];
    const from = ([x, y]: Place, beyond: number, above: number): Place => [
      x + (out[0] * beyond + up[0] * above) * unit,
      y + (out[1] * beyond + up[1] * above) * unit,
    ];
    const above = line.map((place, index) => {
      const share = index / (line.length - 1);
      const thick =
        LineThick.outer + (LineThick.inner - LineThick.outer) * share;
      return from(place, 0, thick);
    });
    const below = line.map((place) => from(place, 0, -LineOver));
    const tip = from(outer, LineBeyond, LineThick.outer);
    return [[tip, ...between(above, below)]];
  };
}

/** How far the edge of a wig can be from where a forehead ends, to each side. */
const Hairline = { over: 0.2, under: 0.25 };

/** A band along the top of the forehead, where the lace of a wig is glued. */
function hairlineOf({ places, unit }: Drawn): ReadonlyArray<readonly Place[]> {
  const [x, y] = middleOf(places[33]!, places[263]!);
  const moved = (by: number) =>
    Forehead.map((index): Place => {
      const [atX, atY] = places[index]!;
      const far = Math.max(Math.hypot(atX - x, atY - y), Number.EPSILON);
      const share = Math.max(0, 1 + (by * unit) / far);
      return [x + (atX - x) * share, y + (atY - y) * share];
    });
  return [between(moved(Hairline.over), moved(-Hairline.under))];
}

const eyeShapes = (eye: Eye): Shape[] => {
  const { upper, lower, crease, below, cheekbone, iris } = eye;
  const opening = between(upper, lower.slice(1, -1));
  return [
    { part: "eyes", soft: 0.015, loops: through(opening) },
    { part: "irises", soft: 0.012, loops: irisOf(opening, iris) },
    { part: "lids", soft: 0.06, loops: through(between(upper, crease)) },
    { part: "lashLine", soft: 0.012, loops: lashLineOf(eye) },
    {
      ...{ part: "underEyes", soft: 0.06 },
      loops: through(between(below, cheekbone)),
    },
  ];
};

const Shapes: readonly Shape[] = [
  ...eyeShapes(Eyes.left),
  ...eyeShapes(Eyes.right),
  ...[
    [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
    [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  ].map((loop): Shape => ({ part: "brows", soft: 0.04, loops: through(loop) })),
  ...[
    [117, 118, 101, 36, 205, 207, 187],
    [346, 347, 330, 266, 425, 427, 411],
  ].map((loop): Shape => ({ part: "cheeks", soft: 0.3, loops: through(loop) })),
  ...[
    [137, 147, 187, 207, 192, 213, 177],
    [366, 376, 411, 427, 416, 433, 401],
  ].map((loop): Shape => ({
    part: "hollows",
    soft: 0.25,
    loops: through(loop),
  })),
  { part: "lips", soft: 0.025, loops: through(Mouth.outer, Mouth.inner) },
  { part: "teeth", soft: 0.015, loops: through(Mouth.inner) },
  { part: "hairline", soft: 0.15, loops: hairlineOf },
];

/** From beside the left eye down along the jaw, around the chin and up again. */
const Edge: Line = [
  ...[234, 93, 132, 58, 172, 136, 150, 149, 176, 148],
  152,
  ...[377, 400, 378, 379, 365, 397, 288, 361, 323, 454],
];

/** The jaw above the neck, from one side to the other, chin in the middle. */
const Jaw: Line = [
  172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397,
];
/** How far below the jaw a neck starts and ends at most, and steps between. */
const Neck = { from: 0.1, start: 0.5, to: 1.5, step: 0.05, soft: 0.1 };

/**
 * The neck of a face: below the jaw, for as long as there is skin. No model
 * tells where it ends, but a collar, hair or the backdrop do.
 */
export function neckOf(
  places: readonly Place[],
  person: number,
  aspect: number,
  isSkin: (place: Place) => boolean,
): readonly Outline[] {
  const unit = unitOf(places);
  const [top, chin] = [places[10]!, places[152]!];
  const long = Math.hypot(chin[0] - top[0], chin[1] - top[1]);
  if (long === 0) return [];
  const down: Place = [(chin[0] - top[0]) / long, (chin[1] - top[1]) / long];
  const below = ([x, y]: Place, by: number): Place => [
    x + down[0] * by * unit,
    y + down[1] * by * unit,
  ];
  const sides = Jaw.flatMap((index) => {
    const at = (by: number) => below(places[index]!, by);
    let start = Neck.from;
    // The underside of a chin is still taken for the face.
    while (start < Neck.start && !isSkin(at(start))) start += Neck.step;
    let end = start;
    while (end < Neck.to && isSkin(at(end))) end += Neck.step;
    return end === start ? [] : [{ upper: at(start), lower: at(end) }];
  });
  if (sides.length < 3) return [];
  const line = between(
    sides.map(({ upper }) => upper),
    sides.map(({ lower }) => lower),
  );
  const loop = line.map(([x, y]): Place => [x / aspect, y]);
  const soft = Math.min(1, Neck.soft * unit);
  return [{ person, part: "neck", soft, loops: [loop] }];
}

/** Where the features of a face are. Its places are as for `outlinesOfFace`. */
export function featuresOfFace(
  places: readonly Place[],
  person: number,
  aspect: number,
): Face {
  const part = ([x, y]: Place): Place => [x / aspect, y];
  const at = (index: number) => part(places[index]!);
  const between = (from: number, to: number) =>
    part(middleOf(places[from]!, places[to]!));
  return {
    ...{ person, forehead: at(10), chin: at(152) },
    eyes: [between(33, 133), between(362, 263)],
    nose: [at(129), at(358)],
    mouth: [at(61), at(291)],
    edge: Edge.map(at),
  };
}

/** The distance between the eyes of a face, or more for one in profile. */
function unitOf(places: readonly Place[]): number {
  const middle = (from: number, to: number) =>
    middleOf(places[from]!, places[to]!);
  const [left, right] = [middle(33, 133), middle(362, 263)];
  const apart = Math.hypot(right[0] - left[0], right[1] - left[1]);
  // Someone in profile has eyes that are close, and a face as large.
  const [top, chin] = [places[10]!, places[152]!];
  const long = Math.hypot(chin[0] - top[0], chin[1] - top[1]);
  return Math.max(apart, long * 0.35);
}

/**
 * The outlines of a face. Its places are in heights of the photo, those of the
 * outlines are fractions of it.
 */
export function outlinesOfFace(
  places: readonly Place[],
  person: number,
  aspect: number,
): readonly Outline[] {
  const unit = unitOf(places);
  return Shapes.flatMap(({ part, soft, loops }): Outline[] => {
    const lines = loops({ places, unit });
    if (lines.length === 0) return [];
    const toPhoto = ([x, y]: Place): Place => [x / aspect, y];
    return [
      {
        ...{ person, part, soft: Math.min(1, soft * unit) },
        loops: lines.map((line) => line.map(toPhoto)),
      },
    ];
  });
}
