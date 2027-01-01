import type { Layer } from "../edits/edit-graph";
import type { Places } from "./match";
import color from "@shikanime-studio/effects/own/color";
import light from "@shikanime-studio/effects/own/light";
import { applyColor } from "@shikanime-studio/effects/testings/drawing";
import { everyColor } from "@shikanime-studio/images";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  anyTiles,
  drawPicture,
  fullTiles,
  tiled,
} from "../../testings/picture";
import {
  createEdits,
  history,
  newMaskOf,
  setParam,
  systemStamp,
} from "../edits/edits";
import {
  farFrom,
  lightOf,
  matchLight,
  MatchParts,
  moveTo,
  placesOf,
} from "./match";

/** A pixel for each tile. More of the same change nothing but the time. */
const Side = 4;
type Tiles = (x: number, y: number) => readonly [number, number, number];

/** What Fade's own effects make of a picture, on the processor. */
const drawn = (tiles: Tiles, places: Places) => {
  const [exposure, contrast, temperature, tint, saturation] = places;
  return lightOf(
    drawPicture(Side, Side, (x, y) => {
      const [r, g, b] = tiles(x / Side, y / Side);
      const toned = applyColor(
        light,
        { exposure: exposure!, contrast: contrast! },
        [r / 255, g / 255, b / 255],
      );
      const [red, green, blue] = applyColor(
        color,
        {
          ...{ temperature: temperature!, tint: tint! },
          saturation: saturation!,
        },
        toned,
      );
      return [red * 255, green * 255, blue * 255];
    }),
  );
};

const amount = (most: number) =>
  fc.double({ min: -most, max: most, noNaN: true });
const places = fc.tuple(
  ...[amount(0.6), amount(0.2), amount(0.4), amount(0.4), amount(0.4)],
);
const start = [0, 0, 0, 0, 0];

/** Dark with tint alone looks almost right here, and is not. */
const stuck = tiled(
  [
    ...["000", "001", "111", "011", "110", "101", "000", "101"],
    ...["110", "001", "001", "010", "010", "011", "111", "110"],
  ].map((color) => {
    const [r, g, b] = Array.from(color, (full) => Number(full) * 255);
    return [r!, g!, b!];
  }),
);

describe("matchLight", () => {
  it("makes a photo look like itself in another light", async () => {
    await fc.assert(
      fc.asyncProperty(anyTiles, places, async (tiles, moved) => {
        const wanted = drawn(tiles, moved);
        const look = (at: Places) => Effect.sync(() => drawn(tiles, at));
        const found = await Effect.runPromise(matchLight(start, wanted, look));
        const before = farFrom(drawn(tiles, start), wanted);
        const left = farFrom(drawn(tiles, found), wanted);
        expect(left).toBeLessThanOrEqual(Math.max(0.02, before * 0.25));
      }),
      { numRuns: 20 },
    );
  });

  it("does so with full colors too, which hide what a slider does", async () => {
    await fc.assert(
      fc.asyncProperty(fullTiles, places, async (tiles, moved) => {
        const wanted = drawn(tiles, moved);
        const look = (at: Places) => Effect.sync(() => drawn(tiles, at));
        const found = await Effect.runPromise(matchLight(start, wanted, look));
        const before = farFrom(drawn(tiles, start), wanted);
        const left = farFrom(drawn(tiles, found), wanted);
        expect(left).toBeLessThanOrEqual(Math.max(0.03, before * 0.3));
      }),
      { numRuns: 60, examples: [[stuck, [-0.6, 0, 0, 0, 0]]] },
    );
  });

  it("never makes it worse, whatever the other photo shows", async () => {
    await fc.assert(
      fc.asyncProperty(anyTiles, anyTiles, places, async (one, other, from) => {
        const wanted = drawn(other, start);
        const look = (at: Places) => Effect.sync(() => drawn(one, at));
        const found = await Effect.runPromise(matchLight(from, wanted, look));
        expect(found.every(Number.isFinite)).toBe(true);
        expect(farFrom(drawn(one, found), wanted)).toBeLessThanOrEqual(
          farFrom(drawn(one, from), wanted),
        );
      }),
      { numRuns: 10 },
    );
  });
});

const anyPart = fc.constantFrom(...MatchParts);

describe("moveTo", () => {
  it("is one version with the sliders there, or none when they are", async () => {
    await fc.assert(
      fc.property(places, anyPart, (to, part) => {
        const edits = createEdits(systemStamp);
        const moved = moveTo(edits, to, part, systemStamp);
        expect(placesOf(moved.draft, part)).toEqual(
          to.map((place) => place + 0),
        );
        // What a person did stays as it was, and the match goes over it.
        expect(moved.draft[0]).toEqual(edits.draft[0]);
        expect(moved.draft).toHaveLength(to.some((at) => at !== 0) ? 2 : 1);
        expect(history(moved)).toHaveLength(to.some((at) => at !== 0) ? 2 : 1);
        expect(moveTo(moved, to, part, systemStamp)).toEqual(moved);
        // Another match changes that step, and none takes it away.
        const back = moveTo(moved, start, part, systemStamp);
        expect(back.draft).toEqual(edits.draft);
        // What someone else did in it outlasts every match.
        const [, step] = moved.draft;
        if (!step) return;
        const grown = setParam(moved, step.id, "grain", "amount", 1);
        for (const next of [to.map((at) => at / 2), start]) {
          const again = moveTo(grown, next, part, systemStamp);
          expect(again.draft[1]).toMatchObject({
            modules: { grain: { amount: 1 } },
          });
        }
      }),
    );
  });

  it("keeps what each part of the photo got from the other", async () => {
    await fc.assert(
      fc.property(places, places, (all, behind) => {
        const edits = createEdits(systemStamp);
        const moved = moveTo(edits, all, "whole", systemStamp);
        const both = moveTo(moved, behind, "backdrop", systemStamp);
        expect(placesOf(both.draft, "whole")).toEqual(
          placesOf(moved.draft, "whole"),
        );
        expect(placesOf(both.draft, "backdrop")).toEqual(
          behind.map((place) => place + 0),
        );
      }),
    );
  });

  it("leaves a step alone that someone gave other places or colors", async () => {
    const range = { ...everyColor, hue: 0.3, hueWidth: 0.1 };
    const mask = { kind: "brush", strokes: [], inverted: false } as const;
    const backdrop = newMaskOf("backdrop");
    const otherSide =
      backdrop.kind === "all" ? mask : { ...backdrop, inverted: true };
    const narrowed = fc.constantFrom<Partial<Layer>>(
      { range },
      { mask },
      { mask: otherSide },
    );
    const moving = places.filter((to) => to.some((at) => at !== 0));
    await fc.assert(
      fc.property(moving, moving, narrowed, anyPart, (to, next, own, part) => {
        const moved = moveTo(createEdits(systemStamp), to, part, systemStamp);
        const [first, match] = moved.draft;
        const step = { ...match!, ...own };
        const narrow = { ...moved, draft: [first!, step] };
        const again = moveTo(narrow, next, part, systemStamp);
        expect(again.draft.slice(0, 2)).toEqual(narrow.draft);
        expect(again.draft).toHaveLength(3);
      }),
    );
  });
});

describe("lightOf", () => {
  it("leaves out clear pixels, whatever is in them", async () => {
    const pixels = fc.uint8ClampedArray({ minLength: 4, maxLength: 64 });
    await fc.assert(
      fc.property(pixels, pixels, (some, others) => {
        const withAlpha = (from: Uint8ClampedArray, alpha: number) =>
          Array.from(
            from.subarray(0, from.length - (from.length % 4)),
            (v, i) => (i % 4 === 3 ? alpha : v),
          );
        const seen = withAlpha(some, 255);
        const clear = withAlpha(others, 0);
        const mixed = Uint8ClampedArray.from([...seen, ...clear]);
        expect(lightOf({ data: mixed })).toEqual(
          lightOf({ data: Uint8ClampedArray.from(seen) }),
        );
        expect(lightOf({ data: Uint8ClampedArray.from(clear) })).toEqual([
          ...[0, 0, 0, 0, 0],
        ]);
      }),
    );
  });
});
