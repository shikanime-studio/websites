import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyPlace } from "../../testings/details";
import { degreesOfXmp, placeAt, xmpOfDegrees } from "./place";

const axes = fc.constantFrom("latitude" as const, "longitude" as const);

describe("a place", () => {
  it("is the same after XMP, to ten centimeters", async () => {
    await fc.assert(
      fc.property(anyPlace, axes, ({ latitude, longitude }, axis) => {
        const place = placeAt(latitude, longitude)!;
        expect(Math.abs(place.latitude - latitude)).toBeLessThan(1e-6);
        const read = degreesOfXmp(axis, xmpOfDegrees(axis, place[axis]))!;
        expect(read).toBeCloseTo(place[axis], 7);
      }),
    );
  });

  it("is on Earth, or none", async () => {
    await fc.assert(
      fc.property(fc.double(), fc.double(), (latitude, longitude) => {
        const isOnEarth =
          Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
        const place = placeAt(latitude, longitude);
        // What rounds to the edge is there as well.
        if (isOnEarth) expect(place).not.toBeNull();
        if (Math.abs(latitude) > 90.1) expect(place).toBeNull();
        if (Number.isNaN(latitude + longitude)) expect(place).toBeNull();
      }),
    );
  });

  it("is not read from another text, or from the other axis", async () => {
    await fc.assert(
      fc.property(fc.string(), anyPlace, (text, { latitude }) => {
        expect(degreesOfXmp("latitude", `${text}?`)).toBeNull();
        const written = xmpOfDegrees("latitude", latitude);
        expect(degreesOfXmp("longitude", written)).toBeNull();
      }),
    );
  });
});
