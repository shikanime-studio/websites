import type { FoundPeople } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { faceAreasOf, openEyesOf, opennessOf, ShortestEye } from "./eyes";

type Place = readonly [number, number];

/** An eye as an ellipse, turned by an angle. */
const eye = (
  [x, y]: Place,
  length: number,
  open: number,
  turn: number,
): Place[] =>
  Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2;
    const [u, v] = [
      (Math.cos(angle) * length) / 2,
      (Math.sin(angle) * length * open) / 2,
    ];
    return [
      x + u * Math.cos(turn) - v * Math.sin(turn),
      y + u * Math.sin(turn) + v * Math.cos(turn),
    ];
  });

const open = fc.double({ min: 0, max: 1, noNaN: true });
const turn = fc.double({ min: 0, max: Math.PI, noNaN: true });
const length = fc.double({ min: ShortestEye * 1.1, max: 200, noNaN: true });

const size = { width: 1000, height: 800 };
const outlinesOf = (
  eyes: ReadonlyArray<{ person: number; line: Place[] }>,
): Pick<FoundPeople, "outlines"> => ({
  outlines: eyes.map(({ person, line }) => ({
    ...{ person, part: "eyes", soft: 0 },
    loops: [line.map(([x, y]) => [x / size.width, y / size.height] as const)],
  })),
});

describe("how far eyes are open", () => {
  it("is their height by their length, whatever their size and turn", async () => {
    await fc.assert(
      fc.property(open, length, turn, (height, long, angle) => {
        const line = eye([300, 300], long, height, angle);
        expect(opennessOf(line)).toBeCloseTo(height, 1);
      }),
    );
  });

  it("is not told of eyes that are too small", async () => {
    const short = fc.double({ min: 0, max: ShortestEye * 0.99, noNaN: true });
    await fc.assert(
      fc.property(open, short, turn, (height, long, angle) => {
        expect(opennessOf(eye([300, 300], long, height, angle))).toBeNull();
      }),
    );
  });

  it("goes by the wider eye of each person, so that a wink is fine", async () => {
    const people = fc.array(fc.tuple(open, open), { maxLength: 4 });
    await fc.assert(
      fc.property(people, (faces) => {
        const eyes = faces.flatMap((pair, person) =>
          pair.map((height, side) => ({
            person,
            line: eye([100 + person * 200 + side * 80, 300], 60, height, 0),
          })),
        );
        const found = openEyesOf(outlinesOf(eyes), size);
        expect(found).toHaveLength(faces.length);
        found.forEach((value, i) =>
          expect(value).toBeCloseTo(Math.max(...faces[i]!), 1),
        );
      }),
    );
  });

  it("has a face around all that is known of it, within the photo", async () => {
    const at = fc.tuple(
      fc.double({ min: -50, max: 1050, noNaN: true }),
      fc.double({ min: -50, max: 850, noNaN: true }),
    );
    await fc.assert(
      fc.property(at, at, open, (left, right, height) => {
        const eyes = [left, right].map((place) => ({
          ...{ person: 0, line: eye(place, 60, height, 0) },
        }));
        const [area] = faceAreasOf(outlinesOf(eyes), size);
        expect(area!.left).toBeGreaterThanOrEqual(0);
        expect(area!.top).toBeGreaterThanOrEqual(0);
        expect(area!.right).toBeLessThanOrEqual(size.width);
        expect(area!.bottom).toBeLessThanOrEqual(size.height);
        expect(area!.left).toBeLessThanOrEqual(Math.max(0, left[0]));
        expect(area!.right).toBeGreaterThanOrEqual(
          Math.min(size.width, Math.floor(right[0])),
        );
      }),
    );
  });
});
