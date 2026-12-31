import type { Face } from "@shikanime-studio/images/people";
import type { Place } from "./faces";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  anyDoll,
  awayFrom,
  faceOf,
  foundIn,
  lookAtBody,
  sticksOf,
} from "../../testings/body";
import { findBodies, sidesAt, Widest } from "./bodies";

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const distance = (a: Place, b: Place) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const photo = { width: 600, height: 400 };
const aspect = photo.width / photo.height;
const cell = 1 / photo.height;
const inHeights = ([x, y]: Place): Place => [x * aspect, y];

describe("sidesAt", () => {
  const place = fc.tuple(number(0, 1), number(0, 1));

  it("ends where the body does, or at the usual width when that is too far", async () => {
    const line = fc
      .tuple(place, place)
      .filter(([a, b]) => distance(a, b) > 0.1);
    await fc.assert(
      fc.property(
        ...([line, number(0, 1), number(0.01, 0.2), number(0.2, 3)] as const),
        (line, along, usual, wide) => {
          const half = usual * wide;
          const isOn = (at: Place) => awayFrom(at, line) < half;
          const sides = sidesAt(line, along, usual, isOn)!;
          for (const side of sides) {
            const far = awayFrom(side, line);
            // How finely it is looked for.
            const step = (usual * Widest) / 40;
            if (wide < Widest) expect(Math.abs(far - half)).toBeLessThan(step);
            else expect(far).toBeCloseTo(usual, 9);
          }
        },
      ),
    );
  });

  it("is nothing beside the body", async () => {
    await fc.assert(
      fc.property(place, place, number(0, 1), (a, b, along) => {
        expect(sidesAt([a, b], along, 0.1, () => false)).toBeNull();
      }),
    );
  });
});

describe("findBodies", () => {
  it("measures every part of someone, whichever way up", async () => {
    await fc.assert(
      fc.asyncProperty(anyDoll, async (doll) => {
        const found = foundIn([doll], photo);
        const look = lookAtBody([doll]);
        const [body, ...others] = await Effect.runPromise(
          findBodies(found, look),
        );
        expect(others).toEqual([]);
        expect(body?.person).toBe(0);
        const count = (part: string) =>
          body!.sections.filter((section) => section.part === part).length;
        expect(["shoulders", "waist", "hips"].map(count)).toEqual([1, 1, 1]);
        expect(count("arms")).toBeGreaterThan(5);
        expect(count("legs")).toBeGreaterThan(5);
        const sticks = sticksOf(doll);
        const waist = body!.sections.find(({ part }) => part === "waist")!;
        for (const side of waist.sides) {
          const { line, half } = sticks[0]!;
          const far = awayFrom(inHeights(side), line);
          expect(Math.abs(far - half)).toBeLessThan(2.5 * cell);
        }
      }),
      { numRuns: 20 },
    );
  }, 30_000);

  it("measures each person by themselves", async () => {
    const pair = fc.tuple(anyDoll, anyDoll, number(0.02, 0.06));
    await fc.assert(
      fc.asyncProperty(pair, async ([one, other, limbs]) => {
        const dolls = [
          { ...one, ...{ x: 0.4, turn: 0, limbs } },
          { ...other, ...{ x: 1.1, turn: 0 } },
        ];
        const found = foundIn(dolls, photo);
        const bodies = await Effect.runPromise(
          findBodies(found, lookAtBody(dolls)),
        );
        expect(bodies.map(({ person }) => person)).toEqual([0, 1]);
        bodies.forEach(({ sections }, person) => {
          const { x, long } = dolls[person]!;
          for (const side of sections.flatMap(({ sides }) => sides)) {
            expect(Math.abs(inHeights(side)[0] - x)).toBeLessThan(long * 1.7);
          }
        });
      }),
      { numRuns: 10 },
    );
  });

  it("has nobody whose joints don't show, or who isn't found", async () => {
    await fc.assert(
      fc.asyncProperty(anyDoll, number(0, 0.5), async (doll, shown) => {
        const hidden = lookAtBody([doll], shown);
        const found = foundIn([doll], photo);
        const none = lookAtBody([]);
        expect(await Effect.runPromise(findBodies(found, hidden))).toEqual([]);
        expect(await Effect.runPromise(findBodies(found, none))).toEqual([]);
        const empty = foundIn([], photo);
        expect(
          await Effect.runPromise(findBodies(empty, lookAtBody([doll]))),
        ).toEqual([]);
      }),
      { numRuns: 10 },
    );
  });

  it("has only bodies that belong to the face that was found", async () => {
    const lean = number(-1.2, 1.2);
    const other = fc.constantFrom(
      ...[{ turn: Math.PI }, { size: 1.5 }, { size: 0.05, off: true }],
    );
    await fc.assert(
      fc.asyncProperty(anyDoll, lean, other, async (doll, turn, wrong) => {
        const found = foundIn([doll], photo);
        const look = lookAtBody([doll]);
        const countWith = async (face: Face) => {
          const people = { ...found, faces: [face] };
          return (await Effect.runPromise(findBodies(people, look))).length;
        };
        expect(await countWith(faceOf(doll, aspect, { turn }))).toBe(1);
        const elsewhere = { ...doll, y: doll.y + ("off" in wrong ? 0.1 : 0) };
        expect(await countWith(faceOf(elsewhere, aspect, wrong))).toBe(0);
      }),
      { numRuns: 20 },
    );
  });
});
