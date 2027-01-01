import type { Outline } from "@shikanime-studio/images/people";
import type { Place } from "./faces";
import {
  MostPoints,
  OutlineSchema,
  PhotoParts,
} from "@shikanime-studio/images/people";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyHand, jointsOf, lookAtHands, skinOf } from "../../testings/hands";
import { findHands, lineAround, MostAreas, MostHands } from "./hands";

const photo = { width: 150, height: 100 };
/** To paint the skin of a photo takes a while. */
const numRuns = 40;
const aspect = photo.width / photo.height;
const Tips = [4, 8, 12, 16, 20];
const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const place = fc.tuple(number(0, 1), number(0, 1));

/** Whether a place is in a closed line, and how often that goes around it. */
const isIn = (line: readonly Place[], [x, y]: Place) =>
  line.reduce((isInside, [ax, ay], index) => {
    const [bx, by] = line[(index + 1) % line.length]!;
    const isCrossed = ay > y !== by > y;
    return isCrossed && x < ax + ((y - ay) / (by - ay)) * (bx - ax)
      ? !isInside
      : isInside;
  }, false);

const inHeights = ({ loops }: Outline) =>
  loops.map((loop) => loop.map(([x, y]): Place => [x * aspect, y]));
const shapesOf = (outlines: readonly Outline[], part: Outline["part"]) =>
  outlines.filter((one) => one.part === part).flatMap(inHeights);
const covers = (shapes: readonly (readonly Place[])[], at: Place) =>
  shapes.some((shape) => isIn(shape, at));

describe("lineAround", () => {
  it("has every place inside of it, and turns only one way", async () => {
    await fc.assert(
      fc.property(fc.array(place, { minLength: 4, maxLength: 30 }), (all) => {
        const line = lineAround(all);
        line.forEach(([x, y], index) => {
          const [bx, by] = line[(index + 1) % line.length]!;
          for (const [px, py] of all) {
            const side = (bx - x) * (py - y) - (by - y) * (px - x);
            expect(side).toBeGreaterThan(-1e-9);
          }
        });
      }),
    );
  });
});

describe("findHands", () => {
  it("covers every joint, and the nails only where the back shows", async () => {
    await fc.assert(
      fc.asyncProperty(anyHand, async (hand) => {
        const outlines = await Effect.runPromise(
          findHands(skinOf([hand], photo), lookAtHands([hand])),
        );
        const joints = jointsOf(hand);
        const hands = shapesOf(outlines, "hands");
        for (const joint of joints) expect(covers(hands, joint)).toBe(true);
        const nails = shapesOf(outlines, "nails");
        expect(nails).toHaveLength(hand.isBack ? Tips.length : 0);
        if (hand.isBack) {
          for (const tip of Tips) {
            expect(covers(nails, joints[tip]!)).toBe(true);
          }
        }
        // None is further from a joint than a hand is wide.
        for (const [x, y] of hands.flat()) {
          const away = joints.map(([a, b]) => Math.hypot(a - x, b - y));
          expect(Math.min(...away)).toBeLessThan(hand.long * 0.6);
        }
      }),
      { numRuns },
    );
  });

  it("gives outlines that can be drawn, each of whose hand it is", async () => {
    const isOutline = Schema.is(OutlineSchema);
    await fc.assert(
      fc.asyncProperty(anyHand, anyHand, async (one, other) => {
        const pair = [
          { ...one, x: 0.35, long: 0.08 },
          { ...other, x: 1.15, long: 0.08 },
        ];
        const outlines = await Effect.runPromise(
          findHands(skinOf(pair, photo), lookAtHands(pair)),
        );
        for (const outline of outlines) {
          expect(isOutline(outline)).toBe(true);
          expect(outline.loops.flat().length).toBeLessThanOrEqual(MostPoints);
          const [x] = outline.loops[0]![0]!;
          expect(outline.person).toBe(x < 0.5 ? 0 : 1);
        }
        expect(new Set(outlines.map(({ person }) => person)).size).toBe(2);
      }),
      { numRuns },
    );
  });

  it("leaves gloves alone, and looks only so often", async () => {
    await fc.assert(
      fc.asyncProperty(anyHand, async (hand) => {
        const looks = lookAtHands([hand]);
        const found = skinOf([hand], photo, "clothes");
        expect(await Effect.runPromise(findHands(found, looks))).toEqual([]);

        // Something that sees hands everywhere, on skin in many pieces.
        let [areas, hands] = [0, 0];
        const spotted = skinOf([hand], photo);
        const body = PhotoParts.indexOf("body") * photo.width * photo.height;
        for (let at = 0; at < photo.width * photo.height; at++) {
          const isGap =
            at % 10 === 0 || Math.floor(at / photo.width) % 10 === 0;
          spotted.parts[body + at] = isGap ? 0 : 255;
        }
        await Effect.runPromise(
          findHands(spotted, {
            forPalms: () =>
              Effect.sync(() => {
                areas++;
                return [0.1, 0.3, 0.5, 0.7, 0.9].map((x) => ({
                  ...{ score: 0.9, side: 0.01, middle: [x, 0.5] as const },
                  ...{ wrist: [x, 0.5] as const, knuckle: [x, 0.4] as const },
                }));
              }),
            atHand: (area) => {
              hands++;
              return looks.atHand(area);
            },
          }),
        );
        expect(areas).toBeLessThanOrEqual(1 + MostAreas);
        expect(hands).toBeLessThanOrEqual(2 * MostHands);
      }),
      { numRuns: 20 },
    );
  });
});
