import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { point } from "../../testings/places";
import { boundsOf, initialOf } from "./live-map";

describe("boundsOf", () => {
  it("has every point in it, and no room to spare", async () => {
    await fc.assert(
      fc.property(fc.array(point, { minLength: 1 }), (points) => {
        const bounds = boundsOf(points);
        if (!bounds) throw new Error("There are points");
        for (const { lat, lng } of points) {
          expect(lat).toBeLessThanOrEqual(bounds.north);
          expect(lat).toBeGreaterThanOrEqual(bounds.south);
          expect(lng).toBeLessThanOrEqual(bounds.east);
          expect(lng).toBeGreaterThanOrEqual(bounds.west);
        }
        expect(points.some(({ lat }) => lat === bounds.north)).toBe(true);
        expect(points.some(({ lat }) => lat === bounds.south)).toBe(true);
        expect(points.some(({ lng }) => lng === bounds.east)).toBe(true);
        expect(points.some(({ lng }) => lng === bounds.west)).toBe(true);
      }),
    );
    expect(boundsOf([])).toBeNull();
  });
});

describe("initialOf", () => {
  it("is something to read, whatever people are called", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (name) => {
        const initial = initialOf(name);
        expect(initial.trim()).not.toBe("");
        // Half of a character would show as a box.
        expect(() => encodeURIComponent(initial)).not.toThrow();
      }),
    );
  });
});
