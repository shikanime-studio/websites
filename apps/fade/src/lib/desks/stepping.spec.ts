import type { Switching } from "./stepping";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepOn } from "./stepping";

const ids = fc.uniqueArray(fc.string(), { minLength: 1, maxLength: 8 });

describe("stepOn", () => {
  it("comes by each of them, and back to the first", async () => {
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
