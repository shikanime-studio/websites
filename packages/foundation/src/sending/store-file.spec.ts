import { Duration } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { longest } from "./store-file";

const size = fc.nat(1e9);
const slowest = fc.record({
  bytesPerSecond: fc.integer({ min: 1, max: 1e6 }),
  atLeast: fc.integer({ min: 0, max: 60 }).map(Duration.seconds),
});

it("waits for a file as long as the slowest connection takes", async () => {
  await fc.assert(
    fc.property(size, slowest, (size, slowest) => {
      const { bytesPerSecond, atLeast } = slowest;
      const seconds = Duration.toSeconds(longest(size, slowest));
      const sending = seconds - Duration.toSeconds(atLeast);
      expect(sending * bytesPerSecond).toBeGreaterThanOrEqual(size);
      expect((sending - 1) * bytesPerSecond).toBeLessThan(size);
    }),
  );
});
