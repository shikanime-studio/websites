import type { FacePart } from "@shikanime-studio/images/people";
import type { FaceArea, Place } from "./faces";
import { FaceParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { facePlaces, lookAt, lookAtFace, scene } from "../../testings/scene";
import { areaOf } from "./clip";
import { areaOfFace, findFaces, placeIn } from "./faces";
import { findPeople } from "./find-people";
import { featuresOfFace, neckOf, outlinesOfFace } from "./outlines";
import { emptyMap, mapSizeOf } from "./part-map";

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const turn = number(-Math.PI, Math.PI);
const figure = fc.record({
  ...{ x: number(0, 2), y: number(0, 1), head: number(0.05, 0.8) },
});
const distance = (a: Place, b: Place) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("placeIn", () => {
  it("keeps the middle, and distances but for the size of the area", async () => {
    const area: fc.Arbitrary<FaceArea> = fc.record({
      ...{ x: number(0, 2), y: number(0, 1), side: number(0.01, 2), turn },
    });
    const place = fc.tuple(number(0, 1), number(0, 1));
    await fc.assert(
      fc.property(area, place, place, (area, a, b) => {
        const middle: Place = [area.x, area.y];
        expect(distance(placeIn(area, [0.5, 0.5]), middle)).toBeCloseTo(0, 9);
        expect(distance(placeIn(area, a), placeIn(area, b))).toBeCloseTo(
          distance(a, b) * area.side,
          9,
        );
      }),
    );
  });
});

describe("areaOfFace", () => {
  it("has all of the face in it, and is turned as the face is", async () => {
    await fc.assert(
      fc.property(figure, turn, (one, turn) => {
        const places = facePlaces(one, turn);
        const area = areaOfFace(places);
        expect(Math.cos(area.turn - turn)).toBeCloseTo(1, 6);
        for (const place of places) {
          expect(distance(place, [area.x, area.y])).toBeLessThan(area.side);
        }
      }),
    );
  });
});

/** What the points of a face tell. A neck also takes where skin is. */
const OfFace = FaceParts.filter((part) => part !== "neck");

describe("outlinesOfFace", () => {
  it("has every part, and goes where the face goes", async () => {
    const aspect = number(0.3, 3);
    await fc.assert(
      fc.property(figure, turn, aspect, fc.nat({ max: 7 }), (...some) => {
        const [one, turn, aspect, person] = some;
        const places = facePlaces(one, turn);
        const outlines = outlinesOfFace(places, person, aspect);
        const parts = outlines.map(({ part }) => part);
        expect(new Set(parts)).toEqual(new Set(OfFace));
        const moved = outlinesOfFace(
          places.map(([x, y]): Place => [x + aspect / 4, y]),
          ...([person, aspect] as const),
        );
        outlines.forEach((outline, i) => {
          expect(outline.person).toBe(person);
          expect(outline.soft).toBeGreaterThan(0);
          outline.loops.flat().forEach(([x, y], at) => {
            const [toX, toY] = moved[i]!.loops.flat()[at]!;
            expect(toX - x).toBeCloseTo(0.25, 6);
            expect(toY).toBeCloseTo(y, 9);
          });
        });
      }),
    );
  });
});

describe("neckOf", () => {
  it("is below the chin, and ends where the skin does", async () => {
    await fc.assert(
      fc.property(figure, turn, number(0.1, 1), (one, turn, collar) => {
        const { x, y, head } = one;
        const places = facePlaces(one, turn);
        const downOf = ([atX, atY]: Place) =>
          ((atY - y) * Math.cos(turn) - (atX - x) * Math.sin(turn)) / head;
        const neck = (isSkin: (place: Place) => boolean) =>
          neckOf(places, 0, 1, isSkin).flatMap(({ loops }) => loops.flat());
        const ends = neck((place) => downOf(place) < 0.45 + collar).map(downOf);
        expect(Math.max(...ends)).toBeLessThan(0.45 + collar + 0.05);
        const long = neck(() => true).map(downOf);
        expect(Math.max(...long)).toBeGreaterThanOrEqual(Math.max(...ends));
        expect(Math.max(...long)).toBeLessThan(1.1);
        expect(neck(() => false)).toEqual([]);
      }),
    );
  });
});

describe("the outlines of an eye", () => {
  const outlineOf = (places: readonly Place[], part: FacePart) =>
    outlinesOfFace(places, 0, 1).filter((outline) => outline.part === part);

  it("show less of the iris, the more it closes, and then none", async () => {
    await fc.assert(
      fc.property(figure, turn, number(0, 0.9), (one, turn, open) => {
        const closedTo = (share: number) =>
          outlineOf(
            facePlaces(one, 0).map(([x, y], index): Place => {
              const isIris = index >= 468;
              const lid = one.y - 0.1 * one.head;
              const place: Place = [x, isIris ? y : lid + (y - lid) * share];
              return placeIn({ x: 0, y: 0, side: 1, turn }, [
                place[0] + 0.5,
                place[1] + 0.5,
              ]);
            }),
            "irises",
          );
        const shown = (outlines: ReturnType<typeof closedTo>) =>
          outlines
            .flatMap(({ loops }) => loops)
            .reduce((sum, loop) => sum + Math.abs(areaOf(loop)), 0);
        expect(shown(closedTo(open))).toBeLessThan(shown(closedTo(1)));
        expect(shown(closedTo(0))).toBeCloseTo(0, 9);
      }),
    );
  });

  it("have a line along the upper lashes, away from the lower ones", async () => {
    await fc.assert(
      fc.property(figure, turn, (one, turn) => {
        const places = facePlaces(one, turn);
        const lines = outlineOf(places, "lashLine");
        expect(lines).toHaveLength(2);
        const [first] = lines.flatMap(({ loops }) => loops);
        const middle = (sum: Place, [x, y]: Place): Place => [
          sum[0] + x / first!.length,
          sum[1] + y / first!.length,
        ];
        const at = first!.reduce(middle, [0, 0]);
        const [upper, lower] = [places[159]!, places[145]!];
        expect(distance(at, upper)).toBeLessThan(distance(at, lower));
      }),
    );
  });
});

describe("findFaces", () => {
  it("finds the same face however it is turned", async () => {
    await fc.assert(
      fc.property(scene, turn, ({ photo, figures }, turn) => {
        const found = Effect.runSync(
          findPeople(photo, lookAt(figures, photo), lookAtFace(figures, turn)),
        );
        const { faces } = found;
        // The body stays upright here, so a neck is where a jaw happens to be.
        const outlines = found.outlines.filter(({ part }) => part !== "neck");
        const map = mapSizeOf(photo);
        const aspect = map.width / map.height;
        const wanted = figures.flatMap((one, person) =>
          outlinesOfFace(facePlaces(one, turn), person, aspect),
        );
        expect(outlines).toHaveLength(wanted.length);
        expect(faces).toHaveLength(figures.length);
        for (const { person, eyes, edge } of faces) {
          const places = facePlaces(figures[person]!, turn);
          const known = featuresOfFace(places, person, aspect);
          [...eyes, ...edge].forEach((place, at) => {
            const other = [...known.eyes, ...known.edge][at]!;
            expect(distance(place, other)).toBeLessThan(1e-6);
          });
        }
        for (const { person, part, loops } of outlines) {
          const near = wanted.some(
            (one) =>
              one.person === person &&
              one.part === part &&
              one.loops.flat().every((place, at) => {
                return distance(place, loops.flat()[at]!) < 1e-6;
              }),
          );
          expect(near).toBe(true);
        }
      }),
      { numRuns: 15 },
    );
  });

  it("does not look when no face shows", () => {
    const size = { width: 40, height: 30 };
    const faces = Effect.runSync(
      findFaces(emptyMap(size), new Uint8Array(1200), () =>
        Effect.die("It looked"),
      ),
    );
    expect(faces).toEqual({ outlines: [], faces: [] });
  });
});
