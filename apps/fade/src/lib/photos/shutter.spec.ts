import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shutterOf } from "./shutter";

const numbers = new Intl.NumberFormat("en");

describe("shutterOf", () => {
  it("writes a short time as the part of a second it was set to", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 32_000 }), (part) => {
        expect(shutterOf(1 / part, numbers)).toBe(`1/${part}s`);
      }),
    );
  });

  it("writes a second and more as seconds", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 900 }), (seconds) => {
        expect(shutterOf(seconds, numbers)).toBe(`${seconds}s`);
      }),
    );
  });
});
