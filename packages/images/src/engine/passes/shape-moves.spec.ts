import type { Mask, Overlay } from "../graph/overlay";
import type { Face } from "../graph/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyFace } from "../graph/people-fixture";
import { builtinPlugins } from "../plugins";
import { frameUvOf, framingOf, photoUvOf } from "./framing";
import { movesOfShapes } from "./shape-moves";

const photo = { width: 300, height: 200 };
const aspect = photo.width / photo.height;
const values = fc.double({ min: -1, max: 1, noNaN: true });
const everywhere: Mask = { kind: "all" };
const overlayOf = (
  chin: number,
  mask: Mask = everywhere,
  opacity = 1,
): Overlay => ({
  modules: { face: { chin } },
  ...{ mask, opacity },
});
const knownWith = (faces: readonly Face[]) => ({
  ...photo,
  people: { faces, bodies: [] },
});
const movesIn = (faces: readonly Face[], overlay: Overlay) =>
  movesOfShapes([overlay], builtinPlugins, knownWith(faces));
const twoFaces = fc.tuple(
  anyFace(aspect, fc.constant(0)),
  anyFace(aspect, fc.constant(1)),
);

describe("movesOfShapes", () => {
  it("bends nothing until faces are found, and none that is not asked for", async () => {
    await fc.assert(
      fc.property(twoFaces, values, (faces, chin) => {
        const known = knownWith(faces);
        const asked = [overlayOf(chin)];
        expect(movesOfShapes(asked, builtinPlugins, photo)).toEqual([]);
        expect(movesOfShapes(asked, [], known)).toEqual([]);
        expect(movesIn(faces, overlayOf(0))).toEqual([]);
        expect(movesIn(faces, overlayOf(chin, everywhere, 0))).toEqual([]);
      }),
    );
  });

  it("is for the person that the mask is for", async () => {
    const persons = fc.nat({ max: 1 });
    await fc.assert(
      fc.property(
        twoFaces,
        persons,
        fc.boolean(),
        (faces, person, inverted) => {
          const mask: Mask = {
            ...{ kind: "people", person, parts: ["face"], inverted },
          };
          const chosen = faces[inverted ? 1 - person : person]!;
          const wanted = movesIn([chosen], overlayOf(1));
          expect(wanted.length).toBeGreaterThan(0);
          expect(movesIn(faces, overlayOf(1, mask))).toEqual(wanted);
        },
      ),
    );
  });

  it("does as much less as its overlay shows less", async () => {
    const part = fc.double({ min: 0.1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(twoFaces, values, part, (faces, chin, opacity) => {
        const less = movesIn(faces, overlayOf(chin, everywhere, opacity));
        expect(less).toEqual(movesIn(faces, overlayOf(chin * opacity)));
      }),
    );
  });
});

describe("a photo with strokes over faces", () => {
  it("is bent by the faces first, and can be found back", async () => {
    const place = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(twoFaces, values, place, place, (faces, chin, x, y) => {
        const stroke = {
          ...({ kind: "push", size: 0.2, strength: 1 } as const),
          points: [x, y, y, x],
        };
        const overlay = { ...overlayOf(chin), reshape: [stroke] };
        const known = knownWith(faces);
        const framing = framingOf([overlay], builtinPlugins, known);
        const first = movesIn(faces, overlay);
        const { moves, settled } = framing.bent ?? { moves: [], settled: 0 };
        expect(moves.slice(0, first.length)).toEqual(first);
        expect(settled).toBe(first.length);
        const [backX, backY] = frameUvOf(framing, photoUvOf(framing, [x, y]));
        expect(backX).toBeCloseTo(x, 5);
        expect(backY).toBeCloseTo(y, 5);
      }),
    );
  });
});
