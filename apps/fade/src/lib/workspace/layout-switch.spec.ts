import type { Switching } from "./layout-switch";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lastUsedFirst, stepOn } from "./layout-switch";

const ids = fc.uniqueArray(fc.string(), { minLength: 1, maxLength: 8 });
const layouts = ids.chain((ids) =>
  fc.record({
    ids: fc.constant(ids),
    used: fc.constantFrom(...ids),
    // Some of them may be deleted by now.
    before: fc.array(fc.oneof(fc.constantFrom(...ids), fc.string())),
  }),
);

describe("lastUsedFirst", () => {
  it("has each layout once, from the one that is used back", async () => {
    await fc.assert(
      fc.property(layouts, ({ ids, used, before }) => {
        const order = lastUsedFirst(ids, used, before);
        expect(order[0]).toBe(used);
        expect([...order].sort()).toEqual([...ids].sort());
        const last = before.find((id) => id !== used && ids.includes(id));
        if (last !== undefined) expect(order[1]).toBe(last);
      }),
    );
  });
});

describe("stepOn", () => {
  it("comes by every layout, and back to the first", async () => {
    await fc.assert(
      fc.property(ids, (ids) => {
        let now: Switching = { ids, at: 0 };
        const seen = ids.map(() => {
          now = stepOn(now);
          return now.at;
        });
        expect(new Set(seen).size).toBe(ids.length);
        expect(now.at).toBe(0);
      }),
    );
  });
});
