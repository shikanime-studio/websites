import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { STATUS_BADGE_VARIANT, statusVariant, stepState } from "./status";

describe("statusVariant", () => {
  it("maps every lifecycle stage to a badge variant", () => {
    expect(statusVariant("requested")).toBe("neutral");
    expect(statusVariant("accepted")).toBe("neutral");
    expect(statusVariant("scheduled")).toBe("orange");
    expect(statusVariant("completed")).toBe("orange");
    expect(statusVariant("delivered")).toBe("green");
  });

  it("keeps the map and the helper in sync", () => {
    for (const [status, variant] of Object.entries(STATUS_BADGE_VARIANT)) {
      expect(statusVariant(status as keyof typeof STATUS_BADGE_VARIANT)).toBe(
        variant,
      );
    }
  });
});

describe("stepState", () => {
  it("lights one step, with all that is done before it", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 20 }).chain((total) =>
          fc.record({
            total: fc.constant(total),
            current: fc.nat({ max: total - 1 }),
          }),
        ),
        ({ total, current }) => {
          const track = Array.from({ length: total }, (_, step) =>
            stepState(step, current),
          );
          expect(track).toEqual([
            ...Array.from({length: current}).fill("done"),
            "current",
            ...Array.from({length: total - current - 1}).fill("upcoming"),
          ]);
        },
      ),
    );
  });
});
