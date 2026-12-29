import type { ReshapeStroke } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import type { ReshapeTool } from "./reshape";
import { movesOf, ReshapeStrokeSchema } from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  continueReshape,
  isReshaping,
  ReshapeKinds,
  startReshape,
} from "./reshape";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
/** A pointer can leave the photo while it is held down. */
const place: fc.Arbitrary<Point> = fc.record({
  x: within(-3, 4),
  y: within(-3, 4),
});
const tool: fc.Arbitrary<ReshapeTool> = fc.record({
  kind: fc.constantFrom(...ReshapeKinds),
  size: within(0.02, 0.5),
  strength: within(0.05, 1),
});
const side = fc.integer({ min: 100, max: 8000 });
const photo = fc.record({ width: side, height: side });
const areStrokes = Schema.is(Schema.Array(ReshapeStrokeSchema));

describe("a stroke that bends", () => {
  it("can be kept, wherever the pointer went, and leaves others alone", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(tool, place, fc.array(place))),
        photo,
        (made, size) => {
          let strokes: readonly ReshapeStroke[] = [];
          for (const [tool, start, places] of made) {
            const before = strokes;
            strokes = startReshape(strokes, tool, start);
            for (const to of places) {
              strokes = continueReshape(strokes, [to], size);
            }
            expect(strokes.slice(0, -1)).toEqual(before);
            expect(strokes.at(-1)).toMatchObject(tool);
          }
          expect(areStrokes(strokes)).toBe(true);
        },
      ),
    );
  });

  it("is the same however the places came", async () => {
    await fc.assert(
      fc.property(tool, place, fc.array(place), photo, (one, at, to, size) => {
        const start = startReshape([], one, at);
        const together = continueReshape(start, to, size);
        const alone = to.reduce<readonly ReshapeStroke[]>(
          (strokes, next) => continueReshape(strokes, [next], size),
          start,
        );
        expect(together).toEqual(alone);
      }),
    );
  });

  it("does nothing only while it is a push that went nowhere", async () => {
    await fc.assert(
      fc.property(tool, place, fc.array(place), photo, (one, at, to, size) => {
        const strokes = continueReshape(startReshape([], one, at), to, size);
        const moves = movesOf(strokes, size);
        expect(isReshaping(strokes[0]!)).toBe(moves.length > 0);
      }),
    );
  });
});
