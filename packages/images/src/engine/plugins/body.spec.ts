import type { Body, BodyPart } from "../graph/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BodyParts } from "../graph/people";
import { anyBody } from "../graph/people-fixture";
import { followedBody, movesOfShapes } from "../passes/shape-moves";
import { body } from "./body";

type Pair = readonly [number, number];
type Params = Readonly<Record<string, number>>;

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const part = fc.constantFrom(...BodyParts);
const amount = number(0.05, 1);

const movesFor = (one: Body, params: Params, aspect: number) =>
  movesOfShapes(
    [{ modules: { body: params }, mask: { kind: "all" }, opacity: 1 }],
    [body],
    { width: aspect, height: 1, people: { faces: [], bodies: [one] } },
  );
const lengthOf = ([a, b]: readonly [Pair, Pair], aspect: number) =>
  Math.hypot((b[0] - a[0]) * aspect, b[1] - a[1]);

/** A body with one part in any direction, away from where the photo ends. */
const single = fc
  .record({
    ...{ aspect: number(0.4, 2.5), part, width: number(0.02, 0.1) },
    ...{
      turn: number(-Math.PI, Math.PI),
      x: number(0.4, 0.6),
      y: number(0.3, 0.7),
    },
  })
  .map(({ aspect, part, width, turn, x, y }) => {
    const across = (Math.cos(turn) * width) / 2 / aspect;
    const down = (Math.sin(turn) * width) / 2;
    const sides = [
      [x - across, y - down],
      [x + across, y + down],
    ] as const;
    return { aspect, part, body: { person: 0, sections: [{ part, sides }] } };
  });

describe("body", () => {
  it("makes a part wider or narrower on both sides, and leaves it in place", async () => {
    await fc.assert(
      fc.property(single, amount, ({ aspect, part, body }, amount) => {
        const before = body.sections[0]!.sides;
        for (const value of [amount, -amount]) {
          const moves = movesFor(body, { [part]: value }, aspect);
          const now = followedBody(body, moves, aspect).sections[0]!.sides;
          const width = lengthOf(before, aspect);
          const gain = lengthOf(now, aspect) / width - 1;
          expect(Math.sign(gain)).toBe(Math.sign(value));
          expect(Math.abs(gain)).toBeLessThan(0.3);
          const [left, right] = [0, 1].map((side) =>
            lengthOf([before[side]!, now[side]!], aspect),
          );
          expect(Math.abs(left! - right!)).toBeLessThan(width * 0.01);
        }
      }),
    );
  });

  it("leaves a body alone whose parts are not the ones to change", async () => {
    const aspect = number(0.4, 2.5);
    await fc.assert(
      fc.property(
        anyBody(),
        part,
        amount,
        aspect,
        (one, part, value, aspect) => {
          const others = one.sections.filter(
            (section) => section.part !== part,
          );
          const without: Body = { ...one, sections: others };
          expect(movesFor(without, { [part]: value }, aspect)).toEqual([]);
          expect(movesFor(one, {}, aspect)).toEqual([]);
        },
      ),
    );
  });

  it("has a slider for each part that can be measured", () => {
    const names: readonly BodyPart[] = BodyParts;
    expect(Object.keys(body.params).sort()).toEqual([...names].sort());
  });
});
