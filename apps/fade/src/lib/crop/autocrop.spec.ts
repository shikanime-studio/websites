import type { CropParams, FoundPeople } from "@shikanime-studio/images";
import type { Autocrop } from "./autocrop";
import { frameCrop, PhotoParts, photoUvOf } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawPicture } from "../../testings/picture";
import {
  autocropOf,
  framingIn,
  levelCropOf,
  leveled,
  reshaped,
  withoutPeople,
} from "./autocrop";
import { correctionIn } from "./corrected";
import { Aspects, uncropped } from "./crop";
import { Closenesses, intoFrame } from "./frame-people";

const limits = {
  ...{ mostTilt: 8, shortestLine: 0.06, leastLines: 0.2, leastGain: 0.15 },
  ...{ leastPerson: 0.25, air: 0.06, leastSide: 0.25 },
};
const Cells = 40;

/** Someone who stands in the photo, as fractions of it. */
interface Standing {
  readonly x: number;
  readonly top: number;
  readonly wide: number;
  readonly high: number;
}

/** A map with these people, each a plain block with a face at its top. */
function mapOf(people: readonly Standing[]): FoundPeople {
  const places = Cells * Cells;
  const parts = new Uint8Array(places * PhotoParts.length);
  const whose = new Uint8Array(places);
  const isIn = ({ x, top, wide, high }: Standing, u: number, v: number) =>
    Math.abs(u - x) < wide / 2 && v > top && v < top + high;
  for (let at = 0; at < places; at++) {
    const [u, v] = [(at % Cells) + 0.5, Math.floor(at / Cells) + 0.5];
    const person = people.findIndex((one) => isIn(one, u / Cells, v / Cells));
    const part = person < 0 ? "backdrop" : "clothes";
    parts[PhotoParts.indexOf(part) * places + at] = 255;
    whose[at] = Math.max(0, person);
  }
  return {
    ...{ width: Cells, height: Cells, count: people.length },
    ...{ people: whose, parts, outlines: [], bodies: [] },
    faces: people.map(({ x, top, high }, person) => {
      const at = (down: number) => [x, top + high * down] as const;
      const pair = [at(0.07), at(0.07)] as const;
      return {
        ...{ person, forehead: at(0.03), chin: at(0.14) },
        ...{ eyes: pair, nose: pair, mouth: pair },
        edge: [at(0.05), at(0.14), at(0.05)],
      };
    }),
  };
}

const standing: fc.Arbitrary<Standing> = fc.record({
  x: fc.double({ min: 0.25, max: 0.75, noNaN: true }),
  top: fc.double({ min: 0.1, max: 0.3, noNaN: true }),
  wide: fc.double({ min: 0.15, max: 0.3, noNaN: true }),
  high: fc.double({ min: 0.4, max: 0.6, noNaN: true }),
});
const photo = fc.record({
  width: fc.integer({ min: 2000, max: 6000 }),
  height: fc.integer({ min: 2000, max: 6000 }),
});
const turned = fc
  .record({ turns: fc.nat(3), mirrored: fc.nat(1) })
  .map((turn): CropParams => ({ ...uncropped, ...turn }));
const wanted: fc.Arbitrary<Autocrop> = fc.record({
  shape: fc.constantFrom(...Aspects),
  close: fc.constantFrom(...Closenesses),
  straightens: fc.boolean(),
});
const tilt = fc.option(fc.double({ min: -8, max: 8, noNaN: true }));

describe("cropping a photo by what is in it", () => {
  it("keeps the shape, and never leaves the photo", async () => {
    const people = fc.option(fc.array(standing, { maxLength: 3 }).map(mapOf));
    await fc.assert(
      fc.property(
        ...([photo, people, tilt, turned, wanted] as const),
        (size, found, lean, before, want) => {
          const what = { photo: size, people: found, tilt: lean };
          const crop = autocropOf(before, what, want, limits);
          for (const side of ["left", "top", "right", "bottom"] as const) {
            expect(crop[side]).toBeGreaterThanOrEqual(0);
            expect(crop[side]).toBeLessThan(1);
          }
          expect([crop.turns, crop.mirrored]).toEqual([
            before.turns,
            before.mirrored,
          ]);
          const [across, down] = want.shape.split(":").map(Number);
          if (!across || !down) return;
          const { width, height } = frameCrop(size, crop).size;
          expect(width / height / (across / down)).toBeCloseTo(1, 1);
        },
      ),
    );
  });

  it("has all of someone in it, whichever way the photo is turned", async () => {
    await fc.assert(
      fc.property(photo, standing, turned, tilt, (size, one, before, lean) => {
        const what = { photo: size, people: mapOf([one]), tilt: lean };
        const want: Autocrop = {
          ...{ shape: "Free", close: "body", straightens: true },
        };
        const crop = autocropOf(before, what, want, limits);
        const into = intoFrame(size, crop);
        // As far as the cells of the map can tell.
        const near = 1 / Cells;
        for (const [x, y] of [-0.5, 0.5].flatMap((side) => [
          into([one.x + side * one.wide, one.top]),
          into([one.x + side * one.wide, one.top + one.high]),
        ])) {
          // Straightening cuts corners off, and who stands there with them.
          const kept = (at: number) => Math.max(0, Math.min(1, at));
          expect(kept(x)).toBeGreaterThanOrEqual(crop.left - near);
          expect(kept(x)).toBeLessThanOrEqual(1 - crop.right + near);
          expect(kept(y)).toBeGreaterThanOrEqual(crop.top - near);
          expect(kept(y)).toBeLessThanOrEqual(1 - crop.bottom + near);
        }
      }),
    );
  });

  it("has someone's face in it, however far people are apart", async () => {
    const beside = fc
      .tuple(standing, standing)
      .map(([one, other]): [Standing, Standing] => [
        { ...one, x: 0.15 },
        { ...other, x: 0.85 },
      ]);
    await fc.assert(
      fc.property(photo, beside, wanted, (size, people, want) => {
        const what = { photo: size, people: mapOf(people), tilt: null };
        const crop = autocropOf(uncropped, what, want, limits);
        const seen = people.filter(
          ({ x, top, high }) =>
            x > crop.left &&
            x < 1 - crop.right &&
            top + high * 0.03 > crop.top &&
            top + high * 0.03 < 1 - crop.bottom,
        );
        expect(seen.length).toBeGreaterThan(0);
      }),
    );
  });

  it("goes closer from all to the face, and has the face each time", async () => {
    await fc.assert(
      fc.property(photo, standing, (size, one) => {
        const what = { photo: size, people: mapOf([one]), tilt: null };
        const crops = Closenesses.map((close) =>
          autocropOf(
            uncropped,
            what,
            { shape: "Free", close, straightens: false },
            limits,
          ),
        );
        const heights = crops.map(({ top, bottom }) => 1 - top - bottom);
        heights.slice(1).forEach((height, i) => {
          expect(height).toBeLessThanOrEqual(heights[i]! + 0.15);
        });
        const eyes = one.top + one.high * 0.07;
        for (const { left, top, right, bottom } of crops) {
          expect(one.x).toBeGreaterThan(left);
          expect(one.x).toBeLessThan(1 - right);
          expect(eyes).toBeGreaterThan(top);
          expect(eyes).toBeLessThan(1 - bottom);
        }
      }),
    );
  });

  it("turns against the lean, also in a mirrored photo", async () => {
    await fc.assert(
      fc.property(photo, tilt, turned, wanted, (size, lean, before, want) => {
        const what = { photo: size, people: null, tilt: lean };
        const { angle } = autocropOf(before, what, want, limits);
        if (lean === null || !want.straightens) expect(angle).toBe(0);
        else expect(angle).toBeCloseTo(before.mirrored === 1 ? lean : -lean);
      }),
    );
  });
});

describe("a place in the frame", () => {
  it("is where the photo is drawn there, also with upright walls", async () => {
    const share = fc.double({ min: 0.05, max: 0.95, noNaN: true });
    const amount = fc.double({ min: -1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        ...([photo, turned, share, share, amount, amount] as const),
        (size, turn, x, y, vertical, horizontal) => {
          const undone = correctionIn([], size, { vertical, horizontal });
          const taken = photoUvOf({ ...frameCrop(size, turn), lens: undone }, [
            x,
            y,
          ]);
          const [u, v] = intoFrame(size, turn, undone)(taken);
          expect(u).toBeCloseTo(x, 6);
          expect(v).toBeCloseTo(y, 6);
        },
      ),
    );
  });
});

describe("cropping a photo by one thing alone", () => {
  it("levels it and leaves the rest as it was", async () => {
    await fc.assert(
      fc.property(tilt, turned, (lean, before) => {
        const { angle, ...rest } = leveled(before, lean);
        const { angle: old, ...others } = before;
        expect(rest).toEqual(others);
        const upright = before.mirrored === 1 ? lean : -(lean ?? 0);
        expect(angle).toBeCloseTo(lean === null ? old : upright!);
      }),
    );
  });

  it("keeps who is in the frame when it levels a photo", async () => {
    const people = fc.constantFrom(...(["body", "half", "face"] as const));
    await fc.assert(
      fc.property(
        ...([photo, standing, turned, tilt, people] as const),
        fc.constantFrom(...Aspects),
        (size, one, turn, lean, first, shape) => {
          const found = { photo: size, people: mapOf([one]), tilt: lean };
          const wanted = { shape, close: first, straightens: false };
          const before = autocropOf(turn, found, wanted, limits);
          const level = levelCropOf(before, found, limits);
          expect(level.angle).toBeCloseTo(leveled(before, lean).angle);
          const shapes = [...Aspects];
          const said = framingIn(level, found, { shapes, first }, limits);
          expect(said).not.toBeNull();
        },
      ),
      {
        // Almost square, where a square is also the shape of the photo.
        examples: [
          [
            { width: 2000, height: 2016 },
            { x: 0.25, top: 0.1, wide: 0.15, high: 0.4 },
            { ...uncropped, turns: 1 },
            0.157,
            "body",
            "1:1",
          ],
        ],
      },
    );
  });

  it("gives it a shape, whichever way it is turned, and keeps its lean", async () => {
    await fc.assert(
      fc.property(
        ...([photo, turned, tilt, fc.constantFrom(...Aspects)] as const),
        (size, turn, lean, shape) => {
          const before = leveled(turn, lean);
          const crop = reshaped(before, size, shape);
          expect(crop.angle).toBe(before.angle);
          const [across, down] = shape.split(":").map(Number);
          if (!across || !down) return;
          const { width, height } = frameCrop(size, crop).size;
          expect(width / height / (across / down)).toBeCloseTo(1, 1);
        },
      ),
    );
  });
});

describe("a picture without its people", () => {
  it("is transparent where they are, and only there", async () => {
    await fc.assert(
      fc.property(standing, (one) => {
        const people = mapOf([one]);
        const picture = drawPicture(Cells, Cells, () => [90, 90, 90]);
        const { data } = withoutPeople(picture, people);
        const clothes = PhotoParts.indexOf("clothes") * Cells * Cells;
        for (let at = 0; at < Cells * Cells; at++) {
          expect(data[at * 4 + 3]).toBe(people.parts[clothes + at] ? 0 : 255);
        }
      }),
      { numRuns: 20 },
    );
  });
});
