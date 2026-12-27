import type { Rgb } from "@shikanime-studio/images";
import { ScopeSize } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  describeColor,
  kindsFor,
  knownScopes,
  paradePixels,
  placeOnVectorscope,
  ScopeIds,
  SkinTone,
  Targets,
  toggleScope,
  vectorscopePixels,
  waveformPixels,
} from "./scopes";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const color = fc.tuple(level, level, level);
const shown = fc.subarray([...ScopeIds]);
const Cells = ScopeSize * ScopeSize;
const place = fc.nat(ScopeSize - 1);

/** Which pixels are not black, as places in the picture. */
const litIn = (pixels: Uint8ClampedArray) =>
  Array.from({ length: pixels.length / 4 }, (_, i) => i).filter((i) =>
    pixels.subarray(i * 4, i * 4 + 3).some((value) => value > 0),
  );

describe("which scopes are shown", () => {
  it("skips what this Fade does not know", async () => {
    await fc.assert(
      fc.property(shown, fc.array(fc.string()), (ids, others) => {
        const strange = others.filter((id) => knownScopes([id]).length === 0);
        expect(knownScopes([...strange, ...ids, ...strange])).toEqual(ids);
      }),
    );
  });

  it("changes by one, and back", async () => {
    await fc.assert(
      fc.property(shown, fc.constantFrom(...ScopeIds), (before, id) => {
        const after = toggleScope(before, id);
        expect(after.includes(id)).toBe(!before.includes(id));
        expect(toggleScope(after, id)).toEqual(before);
      }),
    );
  });

  it("decides what is counted, once each", async () => {
    await fc.assert(
      fc.property(shown, (ids) => {
        const kinds = kindsFor(ids);
        expect(new Set(kinds).size).toBe(kinds.length);
        expect(kinds.includes("vectorscope")).toBe(ids.includes("vectorscope"));
        expect(kinds.includes("waveform")).toBe(
          ids.includes("waveform") || ids.includes("parade"),
        );
      }),
    );
  });
});

describe("a color on the scopes", () => {
  it("is within the vectorscope, and in the middle when gray", async () => {
    await fc.assert(
      fc.property(color, level, (any, gray) => {
        const { x, y } = placeOnVectorscope(any);
        for (const side of [x, y]) {
          expect(side).toBeGreaterThanOrEqual(-1e-4);
          expect(side).toBeLessThanOrEqual(1 + 1e-4);
        }
        const middle = placeOnVectorscope([gray, gray, gray]);
        expect(middle.x).toBeCloseTo(0.5, 5);
        expect(middle.y).toBeCloseTo(0.5, 5);
      }),
    );
  });

  it("is where a video scope has it", () => {
    const [red, yellow, green, , blue] = Targets;
    // Red is at the top, blue at the right, green at the lower left.
    expect(red!.y).toBeLessThan(0.2);
    expect(blue!.x).toBeGreaterThan(0.8);
    expect(green!.x).toBeLessThan(0.5);
    expect(green!.y).toBeGreaterThan(0.5);
    // The line of skin tones is between red and yellow.
    const angle = ({ x, y }: { x: number; y: number }) =>
      Math.atan2(0.5 - y, x - 0.5);
    expect(angle(SkinTone)).toBeGreaterThan(angle(red!));
    expect(angle(SkinTone)).toBeLessThan(angle(yellow!));
  });

  it("is told in whole numbers in their range", async () => {
    await fc.assert(
      fc.property(color, (any: Rgb) => {
        const { hue, saturation, brightness } = describeColor(any);
        expect(hue).toBeGreaterThanOrEqual(0);
        expect(hue).toBeLessThan(360);
        for (const share of [saturation, brightness]) {
          expect(share).toBeGreaterThanOrEqual(0);
          expect(share).toBeLessThanOrEqual(100);
        }
      }),
    );
  });
});

describe("the pictures of the scopes", () => {
  it("light one pixel for one cell, with level 0 at the bottom", async () => {
    await fc.assert(
      fc.property(fc.nat(2), place, place, (channel, x, row) => {
        const waveform = new Uint8Array(Cells * 3);
        waveform[Cells * channel + row * ScopeSize + x] = 255;
        const y = ScopeSize - 1 - row;
        expect(litIn(waveformPixels(waveform))).toEqual([y * ScopeSize + x]);
        expect(litIn(paradePixels(waveform))).toEqual([
          y * ScopeSize * 3 + channel * ScopeSize + x,
        ]);

        const colors = new Uint8Array(Cells);
        colors[row * ScopeSize + x] = 255;
        expect(litIn(vectorscopePixels(colors))).toEqual([y * ScopeSize + x]);
      }),
      { numRuns: 20 },
    );
  });
});
