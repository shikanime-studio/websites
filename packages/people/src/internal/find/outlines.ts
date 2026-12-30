import type { Face, FacePart, Outline } from "@shikanime-studio/images/people";
import type { Place } from "./faces";

/**
 * Which points of a face are around what. They are those of MediaPipe's canonical
 * face, in the order one goes around: `left` is what is left in the photo.
 */

type Line = readonly number[];

const Eyes = {
  left: {
    upper: [33, 246, 161, 160, 159, 158, 157, 173, 133],
    lower: [33, 7, 163, 144, 145, 153, 154, 155, 133],
    crease: [113, 225, 224, 223, 222, 221],
    below: [25, 110, 24, 23, 22, 26, 112],
    cheekbone: [31, 228, 229, 230, 231, 232],
  },
  right: {
    upper: [263, 466, 388, 387, 386, 385, 384, 398, 362],
    lower: [263, 249, 390, 373, 374, 380, 381, 382, 362],
    crease: [342, 445, 444, 443, 442, 441],
    below: [255, 339, 254, 253, 252, 256, 341],
    cheekbone: [261, 448, 449, 450, 451, 452],
  },
};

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

/** From the first line along the second, and back along it. */
const between = (there: Line, back: Line): Line => [
  ...there,
  ...[...back].reverse(),
];

interface Shape {
  readonly part: FacePart;
  /** How far it fades out, as a part of the distance between the eyes. */
  readonly soft: number;
  readonly loops: readonly Line[];
}

const eyeShapes = ({
  upper,
  lower,
  crease,
  below,
  cheekbone,
}: (typeof Eyes)["left"]): Shape[] => [
  { part: "eyes", soft: 0.015, loops: [between(upper, lower.slice(1, -1))] },
  { part: "lids", soft: 0.06, loops: [between(upper, crease)] },
  { part: "underEyes", soft: 0.06, loops: [between(below, cheekbone)] },
];

const Shapes: readonly Shape[] = [
  ...eyeShapes(Eyes.left),
  ...eyeShapes(Eyes.right),
  ...[
    [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
    [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  ].map((loop): Shape => ({ part: "brows", soft: 0.04, loops: [loop] })),
  ...[
    [117, 118, 101, 36, 205, 207, 187],
    [346, 347, 330, 266, 425, 427, 411],
  ].map((loop): Shape => ({ part: "cheeks", soft: 0.3, loops: [loop] })),
  { part: "lips", soft: 0.025, loops: [Mouth.outer, Mouth.inner] },
  { part: "teeth", soft: 0.015, loops: [Mouth.inner] },
];

/** From beside the left eye down along the jaw, around the chin and up again. */
const Edge: Line = [
  ...[234, 93, 132, 58, 172, 136, 150, 149, 176, 148],
  152,
  ...[377, 400, 378, 379, 365, 397, 288, 361, 323, 454],
];

const middleOf = (a: Place, b: Place): Place => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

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

/**
 * The outlines of a face. Its places are in heights of the photo, those of the
 * outlines are fractions of it.
 */
export function outlinesOfFace(
  places: readonly Place[],
  person: number,
  aspect: number,
): readonly Outline[] {
  const middle = (from: number, to: number) =>
    middleOf(places[from]!, places[to]!);
  const [left, right] = [middle(33, 133), middle(362, 263)];
  const apart = Math.hypot(right[0] - left[0], right[1] - left[1]);
  // Someone in profile has eyes that are close, and a face as large.
  const [top, chin] = [places[10]!, places[152]!];
  const long = Math.hypot(chin[0] - top[0], chin[1] - top[1]);
  const unit = Math.max(apart, long * 0.35);
  return Shapes.map(({ part, soft, loops }) => ({
    ...{ person, part, soft: Math.min(1, soft * unit) },
    loops: loops.map((line) =>
      line.map((index) => [places[index]![0] / aspect, places[index]![1]]),
    ),
  }));
}
