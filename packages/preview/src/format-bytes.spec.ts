import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatBytes } from "./format-bytes";

const Units = ["B", "kB", "MB", "GB", "TB"];

describe("formatBytes", () => {
  it("says the size to within a tenth of its unit, below 1024 of it", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1024 ** 5 - 1024 ** 4 }),
        (bytes) => {
          const text = formatBytes(bytes, "en").replaceAll(",", "");
          const unit = text.replace(/^[\d.]+/, "");
          const number = text.slice(0, -unit.length);
          const scale = 1024 ** Units.indexOf(unit);
          expect(Math.abs(Number(number) * scale - bytes)).toBeLessThanOrEqual(
            0.0501 * scale,
          );
          expect(Number(number)).toBeLessThan(1024);
        },
      ),
    );
  });
});
