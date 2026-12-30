import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isTooFast } from "./pace";

it("holds up only who Cloudflare says asks too much", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.string(),
      fc.constantFrom("within", "over", "broken", "missing"),
      async (person, state) => {
        const asked: string[] = [];
        const pace = {
          limit: ({ key }: { key: string }) => {
            asked.push(key);
            return state === "broken"
              ? Promise.reject(new Error("away"))
              : Promise.resolve({ success: state === "within" });
          },
        };
        const held = await Effect.runPromise(
          isTooFast(state === "missing" ? undefined : pace, person),
        );
        expect(held).toBe(state === "over");
        expect(asked).toEqual(state === "missing" ? [] : [person]);
      },
    ),
  );
});
