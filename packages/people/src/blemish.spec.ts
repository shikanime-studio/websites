import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Picture } from "./blemish";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Blemish from "./blemish";

const Side = 160;
/** The face is a square in the middle of the photo. */
const From = 20;
const To = 140;
const isFace = (x: number, y: number) =>
  x >= From && x < To && y >= From && y < To;

function peopleWith(part: "face" | "hair" | "clothes"): FoundPeople {
  const count = Side * Side;
  const parts = new Uint8Array(count * PhotoParts.length);
  for (let at = 0; at < count; at++) {
    const isIn = isFace(at % Side, Math.floor(at / Side));
    // Lint is as large as a face lets expect, so whoever wears clothes has one.
    const isBeside = part === "clothes" && at % Side < From / 2;
    const other = isBeside ? "face" : "backdrop";
    const index = PhotoParts.indexOf(isIn ? part : other);
    parts[index * count + at] = Full;
  }
  return {
    ...{ width: Side, height: Side, count: 1 },
    people: new Uint8Array(count),
    parts,
    outlines: [],
    faces: [],
    bodies: [],
  };
}
const someone = peopleWith("face");
const dressed = peopleWith("clothes");

type Rgb = readonly [number, number, number];
const draw = (colorAt: (x: number, y: number) => Rgb): Picture => {
  const data = new Uint8ClampedArray(Side * Side * 4);
  for (let at = 0; at < Side * Side; at++) {
    data.set([...colorAt(at % Side, Math.floor(at / Side)), 255], at * 4);
  }
  return { width: Side, height: Side, data };
};

/** From very dark skin to very light. */
const skin = fc
  .integer({ min: 60, max: 235 })
  .map((red): Rgb => [red, red * 0.75, red * 0.6]);
/** Light that falls from one side. */
const slope = fc.double({ min: -0.0008, max: 0.0008, noNaN: true });
const place = fc.integer({ min: 40, max: 120 });
const spots = fc.uniqueArray(
  fc.record({
    x: place,
    y: place,
    radius: fc.double({ min: 1.8, max: 3, noNaN: true }),
    red: fc.boolean(),
  }),
  {
    maxLength: 4,
    comparator: (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 20,
  },
);

const lit = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

describe("blemish.find", () => {
  it("finds every spot on any skin, and nothing else", async () => {
    await fc.assert(
      fc.property(skin, slope, spots, (tone, by, list) => {
        const picture = draw((x, y) => {
          const here = lit(tone, 1 + (x - Side / 2) * by);
          const spot = list.find(
            (one) => Math.hypot(x - one.x, y - one.y) <= one.radius,
          );
          if (!spot) return here;
          return spot.red
            ? [here[0], here[1] * 0.7, here[2] * 0.75]
            : lit(here, 0.7);
        });
        const found = Blemish.find(picture, {
          people: someone,
          sensitivity: 0.5,
        });
        expect(found).toHaveLength(list.length);
        for (const spot of list) {
          const [near] = found.filter(
            ({ x, y }) =>
              Math.hypot(x * Side - spot.x - 0.5, y * Side - spot.y - 0.5) <= 3,
          );
          // All of it is covered.
          expect(near!.size * Side).toBeGreaterThanOrEqual(spot.radius);
          expect(near!.size * Side).toBeLessThan(spot.radius * 4);
        }
      }),
      { numRuns: 40 },
    );
  });

  it("finds lint on clothes of any color, be it lighter or darker", async () => {
    const level = fc.integer({ min: 0, max: 255 });
    const cloth = fc.tuple(level, level, level);
    const lint = fc.integer({ min: 100, max: 255 });
    await fc.assert(
      fc.property(cloth, spots, lint, (tone, list, by) => {
        const [red, green, blue] = tone;
        // To the side where there is room for it.
        const other = green < 128 ? green + by / 2 : green - by / 2;
        const picture = draw((x, y) =>
          list.some((one) => Math.hypot(x - one.x, y - one.y) <= one.radius)
            ? [red, other, blue]
            : tone,
        );
        const look = (on: Blemish.On) =>
          Blemish.find(picture, { people: dressed, sensitivity: 0.5, on });
        expect(look("clothes")).toHaveLength(list.length);
        expect(look("skin")).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });

  it("leaves lines, edges and shadows alone", async () => {
    const turn = fc.double({ min: 0, max: Math.PI, noNaN: true });
    const thick = fc.double({ min: 1, max: 60, noNaN: true });
    await fc.assert(
      fc.property(skin, turn, thick, amount(), (tone, angle, width, how) => {
        const picture = draw((x, y) => {
          const across =
            (x - Side / 2) * Math.cos(angle) + (y - Side / 2) * Math.sin(angle);
          // As a camera sees it: a pixel at the edge is a part of both.
          const inside = Math.min(across + 0.5, width - across + 0.5, 1);
          return lit(tone, 1 - 0.4 * Math.max(0, inside));
        });
        expect(
          Blemish.find(picture, { people: someone, sensitivity: how }),
        ).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });

  it("looks at skin only", async () => {
    await fc.assert(
      fc.property(skin, spots, amount(), (tone, list, how) => {
        const picture = draw((x, y) =>
          list.some((one) => Math.hypot(x - one.x, y - one.y) <= one.radius)
            ? lit(tone, 0.7)
            : tone,
        );
        expect(
          Blemish.find(picture, {
            people: peopleWith("hair"),
            sensitivity: how,
          }),
        ).toEqual([]);
      }),
      { numRuns: 20 },
    );
  });

  it("finds no less when it is to find more, and stays on the face", async () => {
    const noise = fc.array(fc.double({ min: 0.75, max: 1, noNaN: true }), {
      minLength: 97,
      maxLength: 97,
    });
    await fc.assert(
      fc.property(skin, noise, amount(), amount(), (tone, by, a, b) => {
        const picture = draw((x, y) =>
          lit(
            tone,
            by[(Math.floor(x / 4) * 31 + Math.floor(y / 4) * 17) % 97]!,
          ),
        );
        const [less, more] = [Math.min(a, b), Math.max(a, b)].map((how) =>
          Blemish.find(picture, { people: someone, sensitivity: how }),
        );
        if (more!.length === 0) expect(less).toEqual([]);
        for (const { x, y } of more!) {
          expect(isFace(Math.floor(x * Side), Math.floor(y * Side))).toBe(true);
        }
      }),
      { numRuns: 20 },
    );
  });
});

function amount() {
  return fc.double({ min: 0, max: 1, noNaN: true });
}
