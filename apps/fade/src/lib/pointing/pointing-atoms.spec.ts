import type { PointAction } from "./pointing-atoms";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { point } from "./pointing-atoms";

const places = fc.option(
  fc.array(fc.record({ by: fc.string(), id: fc.string() })),
  { nil: undefined },
);
const actions: fc.Arbitrary<PointAction> = fc.oneof(
  fc.record({
    _tag: fc.constantFrom("mark" as const, "choose" as const),
    where: places,
  }),
  fc.constant({ _tag: "end" as const }),
);
const states = fc
  .array(actions)
  .map((all) => all.reduce<ReturnType<typeof point>>(point, null));

describe("point", () => {
  it("keeps to what was chosen, whatever is marked after it", async () => {
    await fc.assert(
      fc.property(states, places, places, (now, where, marked) => {
        const chosen = point(now, { _tag: "choose", where });
        fc.pre(chosen !== null);
        expect(point(chosen, { _tag: "mark", where: marked })).toBe(chosen);
      }),
    );
  });

  it("points at nothing once it ends, or without a place", async () => {
    await fc.assert(
      fc.property(states, (now) => {
        expect(point(now, { _tag: "end" })).toBeNull();
        expect(point(now, { _tag: "choose", where: undefined })).toBeNull();
      }),
    );
  });
});
