// @vitest-environment node
import { capacityIn, nextDay } from "@shikanime-studio/std/out-of-capacity";
import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { attempt } from "./attempt";

const failing = (error: Error) =>
  Effect.runPromise(Effect.flip(attempt(() => Promise.reject(error))));

it("keeps what broke to itself, but says when there is no capacity left", async () => {
  await fc.assert(
    fc.asyncProperty(fc.uuid(), async (secret) => {
      const broken = await failing(new Error(secret));
      expect(broken.message).not.toContain(secret);
      expect(capacityIn(broken, 0)).toBeNull();
      const cause = new Error("D1's free tier daily row write limit");
      const met = await failing(new Error(secret, { cause }));
      expect(met.message).not.toContain(secret);
      expect(capacityIn(met, 0)?.until).toBe(nextDay(Date.now()));
    }),
  );
});
