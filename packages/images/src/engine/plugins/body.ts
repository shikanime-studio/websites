import type { BodyPart, Section } from "../graph/people";
import type { Move } from "../passes/reshape";
import { pushBothMoves } from "../passes/reshape";
import { followedBody } from "../passes/shape-moves";
import { defineBodyPlugin } from "../plugin";

/** Changes the shape of bodies with sliders. Lengths are parts of a width. */

/** How much further each side goes at most, and how far around it is bent. */
const Reach: Readonly<Record<BodyPart, { most: number; radius: number }>> = {
  shoulders: { most: 0.09, radius: 0.55 },
  waist: { most: 0.11, radius: 0.8 },
  hips: { most: 0.1, radius: 0.9 },
  // Limbs are measured at several places, which add up.
  arms: { most: 0.09, radius: 1.1 },
  legs: { most: 0.07, radius: 1.1 },
};

/** Pushes both sides of a body apart at one place, or together below zero. */
function widen(
  { part, sides: [left, right] }: Section,
  amount: number,
  aspect: number,
): readonly Move[] {
  const { most, radius } = Reach[part];
  const [x, y] = [right[0] - left[0], right[1] - left[1]];
  const out = amount * most;
  return pushBothMoves(
    [left, right],
    [
      [left[0] - x * out, left[1] - y * out],
      [right[0] + x * out, right[1] + y * out],
    ],
    Math.hypot(x * aspect, y) * radius,
    aspect,
  );
}

const either = { default: 0, min: -1, max: 1, step: 0.01 };

export const body = defineBodyPlugin({
  id: "body",
  label: "Body shape",
  icon: "shirt",
  workspace: "effects",
  hint: "For everyone, or for the person that the step's mask is for. What is right behind them is bent too.",
  params: {
    shoulders: { label: "Shoulder width", ...either },
    waist: { label: "Waist width", ...either },
    hips: { label: "Hip width", ...either },
    arms: { label: "Arm width", ...either },
    legs: { label: "Leg width", ...either },
  },
  shape: (found, params, aspect) => {
    const moves: Move[] = [];
    for (const [index, { part }] of found.sections.entries()) {
      if (params[part] === 0) continue;
      const now = followedBody(found, moves, aspect).sections[index];
      if (now) moves.push(...widen(now, params[part], aspect));
    }
    return moves;
  },
});
