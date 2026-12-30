import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ColorSpaceIdSchema, colorSpaces, ProfileWhite } from "./color-space";
import { iccProfile } from "./icc";

const latin = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/** The parts of a profile by name, as the standard has them. */
function readProfile(bytes: Uint8Array<ArrayBuffer>) {
  const view = new DataView(bytes.buffer);
  const tags = Array.from({ length: view.getUint32(128) }, (_, i) => {
    const at = 132 + i * 12;
    const [from, length] = [view.getUint32(at + 4), view.getUint32(at + 8)];
    const name = latin(bytes.subarray(at, at + 4));
    return { name, from, length };
  });
  const fixed = (name: string, skip = 8) => {
    const { from, length } = tags.find((tag) => tag.name === name)!;
    return Array.from(
      { length: (length - skip) / 4 },
      (_, i) => view.getInt32(from + skip + i * 4) / 65536,
    );
  };
  return { size: view.getUint32(0), tags, fixed };
}

describe("iccProfile", () => {
  it("says how long it is, and where its parts are", () => {
    for (const id of ColorSpaceIdSchema.literals) {
      for (const isLinear of [false, true]) {
        const bytes = iccProfile(colorSpaces[id], isLinear);
        const { size, tags } = readProfile(bytes);
        expect(size).toBe(bytes.length);
        expect(latin(bytes.subarray(36, 40))).toBe("acsp");
        expect(new Set(tags.map(({ name }) => name)).size).toBe(tags.length);
        for (const { from, length } of tags) {
          expect(from % 4).toBe(0);
          expect(from + length).toBeLessThanOrEqual(size);
        }
      }
    }
  });

  it("has colors that make white together", () => {
    for (const id of ColorSpaceIdSchema.literals) {
      const { fixed } = readProfile(iccProfile(colorSpaces[id]));
      const colors = ["rXYZ", "gXYZ", "bXYZ"].map((name) => fixed(name));
      ProfileWhite.forEach((white, i) => {
        const sum = colors.reduce((all, color) => all + color[i]!, 0);
        expect(Math.abs(sum - white)).toBeLessThan(1e-4);
      });
    }
  });

  it("has the curve that the space has", async () => {
    const level = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        fc.constantFrom(...ColorSpaceIdSchema.literals),
        fc.boolean(),
        level,
        (id, isLinear, light) => {
          const space = colorSpaces[id];
          const { fixed } = readProfile(iccProfile(space, isLinear));
          const [g, a = 1, b = 0, c = 0, d = 0] = fixed("rTRC", 12);
          const read = (n: number) =>
            n >= d ? Math.max(0, a * n + b) ** g! : c * n;
          const srgb =
            light <= 0.0031308
              ? light * 12.92
              : 1.055 * light ** (1 / 2.4) - 0.055;
          const own =
            space.curve === "srgb" ? srgb : light ** (1 / space.curve.gamma);
          const written = isLinear ? light : own;
          expect(Math.abs(read(written) - light)).toBeLessThan(1e-4);
        },
      ),
    );
  });
});
