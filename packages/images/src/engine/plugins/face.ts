import type { Face } from "../graph/people";
import type { Move } from "../passes/reshape";
import { Record as Records } from "effect";
import { followed } from "../passes/face-moves";
import { growMoves, pushMoves } from "../passes/reshape";
import { defineShapePlugin } from "../plugin";

/**
 * Changes the shape of faces with sliders. Lengths are parts of the size of the
 * face, which is about how far its eyes are apart.
 */

type Pair = readonly [number, number];

/** What the sliders do at most. */
const Most = {
  width: 0.065,
  jaw: 0.075,
  chin: 0.14,
  eyes: 0.22,
  nose: 0.09,
  mouth: 0.22,
  smile: 0.09,
};

/** Where cheeks and jaw are pushed, from the ear to the chin. */
const CheekPlaces = [0.05, 0.25, 0.45];
const JawPlaces = [0.5, 0.68];

/** How a face lies in the photo, in heights of it. */
function measure(face: Face, aspect: number) {
  const flat = ([x, y]: Pair): Pair => [x * aspect, y];
  const between = (a: Pair, b: Pair): Pair => [b[0] - a[0], b[1] - a[1]];
  const [leftEye, rightEye] = [flat(face.eyes[0]), flat(face.eyes[1])];
  const long = between(flat(face.forehead), flat(face.chin));
  const length = Math.hypot(...long) || 1;
  const down: Pair = [long[0] / length, long[1] / length];
  // Someone in profile has eyes that are close, and a face as large.
  const size = Math.max(
    Math.hypot(...between(leftEye, rightEye)),
    length * 0.35,
  );
  /** To the right of someone upright, as one sees them. */
  const across: Pair = [down[1], -down[0]];
  return { size, down, across };
}

type Frame = ReturnType<typeof measure>;

/** A place that is so far across and down from another. */
const offset = (
  [x, y]: Pair,
  { size, across, down }: Frame,
  right: number,
  below: number,
  aspect: number,
): Pair => [
  x + ((across[0] * right + down[0] * below) * size) / aspect,
  y + (across[1] * right + down[1] * below) * size,
];

/** One change to a face, by how much of it is wanted. */
type Change = (
  face: Face,
  amount: number,
  frame: Frame,
  aspect: number,
) => readonly Move[];

const middleOf = ([a, b]: readonly [Pair, Pair]): Pair => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

/**
 * Pushes two places on both sides of a face so far out and down. One before the
 * other would leave the face lopsided, so the right is done between two halves
 * of the left.
 */
function pushBoth(
  [left, right]: readonly [Pair, Pair],
  [out, below]: Pair,
  radius: number,
  frame: Frame,
  aspect: number,
): readonly Move[] {
  const push = (from: Pair, to: Pair) =>
    pushMoves(from, to, radius * frame.size, aspect);
  const leftEnd = offset(left, frame, -out, below, aspect);
  const halfway = middleOf([left, leftEnd]);
  return [
    ...push(left, halfway),
    ...push(right, offset(right, frame, out, below, aspect)),
    ...push(halfway, leftEnd),
  ];
}

/** Pushes the edge of a face out at some of its places, or in below zero. */
const widen =
  (places: readonly number[], most: number, radius: number): Change =>
  ({ edge }, amount, frame, aspect) => {
    const last = edge.length - 1;
    return places.flatMap((part) => {
      const near = Math.round((part * last) / 2);
      const both = [edge[near]!, edge[last - near]!] as const;
      return pushBoth(both, [amount * most, 0], radius, frame, aspect);
    });
  };

/** In the order they are made, each on what the ones before it made. */
const Changes: Readonly<Record<keyof typeof Most, Change>> = {
  width: widen(CheekPlaces, Most.width, 0.7),
  jaw: widen(JawPlaces, Most.jaw, 0.6),
  chin: ({ chin }, amount, frame, aspect) =>
    pushMoves(
      chin,
      offset(chin, frame, 0, amount * Most.chin, aspect),
      0.75 * frame.size,
      aspect,
    ),
  nose: ({ nose }, amount, frame, aspect) =>
    pushBoth(nose, [amount * Most.nose, 0], 0.3, frame, aspect),
  mouth: ({ mouth }, amount, frame) =>
    growMoves(middleOf(mouth), amount * Most.mouth, 0.7 * frame.size),
  smile: ({ mouth }, amount, frame, aspect) => {
    const up = amount * Most.smile;
    return pushBoth(mouth, [up / 2, -up], 0.32, frame, aspect);
  },
  eyes: ({ eyes }, amount, frame) =>
    eyes.flatMap((at) => growMoves(at, amount * Most.eyes, 0.48 * frame.size)),
};

const either = { default: 0, min: -1, max: 1, step: 0.01 };

export const face = defineShapePlugin({
  id: "face",
  label: "Face shape",
  icon: "venetian-mask",
  workspace: "effects",
  hint: "For everyone, or for the person that the step's mask is for.",
  params: {
    width: { label: "Face width", ...either },
    jaw: { label: "Jaw width", ...either },
    chin: { label: "Chin length", ...either },
    eyes: { label: "Eye size", ...either },
    nose: { label: "Nose width", ...either },
    mouth: { label: "Mouth size", ...either },
    smile: { label: "Smile", ...either },
  },
  shape: (found, params, aspect) => {
    const frame = measure(found, aspect);
    const moves: Move[] = [];
    let now = found;
    for (const name of Records.keys(Changes)) {
      if (params[name] === 0) continue;
      const next = Changes[name](now, params[name], frame, aspect);
      moves.push(...next);
      now = followed(now, next, aspect);
    }
    return moves;
  },
});
