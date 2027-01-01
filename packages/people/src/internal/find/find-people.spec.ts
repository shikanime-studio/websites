import type {
  FoundPeople,
  Outline,
  PhotoPart,
} from "@shikanime-studio/images/people";
import type { Figure } from "../../testings/scene";
import type { Look, Size } from "./part-map";
import {
  FoundPeopleSchema,
  Full,
  PhotoParts,
} from "@shikanime-studio/images/people";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lookAt, lookAtFace, partAt, scene } from "../../testings/scene";
import { areaAround, findPeople, MostPeople } from "./find-people";

const find = (
  photo: Size,
  look: Look<never, never>,
  figures: readonly Figure[] = [],
): FoundPeople => Effect.runSync(findPeople(photo, look, lookAtFace(figures)));

/** What is at the middle of a cell, if that is well inside of something. */
function* certainCells(
  { width, height }: FoundPeople,
  photo: Size,
  figures: readonly Figure[],
) {
  // To the corners too: a cell can be just past the corner of something.
  const steps = [-0.012, 0, 0.012];
  for (let y = 2; y < height; y += 7) {
    for (let x = 2; x < width; x += 7) {
      const at = [(x + 0.5) / width, (y + 0.5) / height] as const;
      const here = partAt(figures, photo, ...at);
      const isSure = steps.every((across) =>
        steps.every((down) => {
          const there = partAt(figures, photo, at[0] + across, at[1] + down);
          return there.part === here.part && there.figure === here.figure;
        }),
      );
      if (isSure) yield { cell: y * width + x, ...here };
    }
  }
}

/** How far from its middle a part of a face goes, in sizes of the head. */
const reachOf = (part: Outline["part"]) => {
  // The edge of a wig is over that of the face, and a neck is below it.
  if (part === "hairline") return 0.6;
  return part === "neck" ? 1.1 : 0.5;
};

describe("findPeople", () => {
  it("tells apart who is there, from left to right, and their parts", async () => {
    await fc.assert(
      fc.property(scene, ({ photo, figures }) => {
        const found = find(photo, lookAt(figures, photo), figures);
        expect(Schema.is(FoundPeopleSchema)(found)).toBe(true);
        expect(found.count).toBe(figures.length);
        // Everyone shows a face, and every part of it.
        const outlined = found.outlines.map(({ person }) => person);
        expect(new Set(outlined)).toEqual(new Set(figures.keys()));
        for (const { person, part, loops } of found.outlines) {
          const { x, y, head } = figures[person]!;
          const reach = reachOf(part) * head;
          for (const [across, down] of loops.flat()) {
            const right = (across * photo.width) / photo.height - x;
            expect(Math.hypot(right, down - y)).toBeLessThan(reach);
          }
        }
        const count = found.width * found.height;
        const shareOf = (part: PhotoPart, cell: number) =>
          found.parts[PhotoParts.indexOf(part) * count + cell]!;
        for (const { cell, part, figure } of certainCells(
          found,
          photo,
          figures,
        )) {
          expect(shareOf(part, cell)).toBeGreaterThan(Full / 2);
          if (figure !== null) expect(found.people[cell]).toBe(figure);
        }
      }),
      { numRuns: 15 },
    );
  });

  it("has an answer whatever it sees, and looks a limited number of times", async () => {
    const noise = fc.record({
      photo: fc.record({
        width: fc.integer({ min: 1, max: 150 }),
        height: fc.integer({ min: 1, max: 150 }),
      }),
      side: fc.integer({ min: 1, max: 12 }),
      seed: fc.nat(),
    });
    await fc.assert(
      fc.property(noise, ({ photo, side, seed }) => {
        let looks = 0;
        const found = find(photo, ({ left, top, width, height }) =>
          Effect.sync(() => {
            looks++;
            expect(left).toBeGreaterThanOrEqual(0);
            expect(top).toBeGreaterThanOrEqual(0);
            expect(left + width).toBeLessThanOrEqual(1 + 1e-9);
            expect(top + height).toBeLessThanOrEqual(1 + 1e-9);
            expect(Math.min(width, height)).toBeGreaterThan(0);
            const shares = new Float32Array(side * side * PhotoParts.length);
            for (let at = 0; at < side * side; at++) {
              const part =
                (seed + at * 7 + looks * at * at) % PhotoParts.length;
              shares[part * side * side + at] = 1;
            }
            return { width: side, height: side, shares };
          }),
        );
        expect(Schema.is(FoundPeopleSchema)(found)).toBe(true);
        expect(found.count).toBeLessThanOrEqual(MostPeople);
        expect(looks).toBeLessThanOrEqual(1 + 2 * MostPeople);
        const last = found.people.reduce((a, b) => Math.max(a, b), 0);
        expect(last).toBeLessThan(Math.max(1, found.count));
      }),
      { numRuns: 40 },
    );
  });
});

describe("areaAround", () => {
  it("has the region in it, and stays in the photo", async () => {
    const side = fc.integer({ min: 1, max: 1024 });
    const some = fc.record({ width: side, height: side }).chain((map) =>
      fc.record({
        map: fc.constant(map),
        across: fc.tuple(
          fc.nat({ max: map.width - 1 }),
          fc.nat({ max: map.width - 1 }),
        ),
        down: fc.tuple(
          fc.nat({ max: map.height - 1 }),
          fc.nat({ max: map.height - 1 }),
        ),
        room: fc.double({ min: 0, max: 2, noNaN: true }),
      }),
    );
    await fc.assert(
      fc.property(some, ({ map, across, down, room }) => {
        const [left, right] = [Math.min(...across), Math.max(...across)];
        const [top, bottom] = [Math.min(...down), Math.max(...down)];
        const area = areaAround(
          { ...{ left, right, top, bottom }, size: 1, middle: [0, 0] },
          map,
          room,
        );
        const near = 1e-9;
        expect(area.left).toBeGreaterThanOrEqual(0);
        expect(area.top).toBeGreaterThanOrEqual(0);
        expect(area.left + area.width).toBeLessThanOrEqual(1 + near);
        expect(area.top + area.height).toBeLessThanOrEqual(1 + near);
        expect(area.left * map.width).toBeLessThanOrEqual(left + near);
        expect(area.top * map.height).toBeLessThanOrEqual(top + near);
        const [endX, endY] = [
          (area.left + area.width) * map.width,
          (area.top + area.height) * map.height,
        ];
        expect(endX).toBeGreaterThanOrEqual(right + 1 - 1e-6);
        expect(endY).toBeGreaterThanOrEqual(bottom + 1 - 1e-6);
      }),
    );
  });
});
