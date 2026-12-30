import * as fc from "fast-check";
import { expect, it } from "vitest";
import { studioRoom } from "./studio-room";

it("is what the settings say", async () => {
  await fc.assert(
    fc.property(fc.maxSafeNat(), (bytes) => {
      expect(studioRoom(bytes)).toBe(bytes);
    }),
  );
});

it("is nothing when they don't say how many bytes", async () => {
  const isBytes = (value: unknown) =>
    Number.isSafeInteger(value) && !(Number(value) < 0);
  await fc.assert(
    fc.property(
      fc.anything().filter((value) => !isBytes(value)),
      (setting) => {
        expect(studioRoom(setting)).toBe(0);
      },
    ),
  );
});
