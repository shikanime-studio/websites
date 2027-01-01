import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isProven, prove } from "./pairing";

const key = fc.stringMatching(/^[0-9a-f]{64}$/);
const side = fc.constantFrom("bridge" as const, "page" as const);
const nonces = fc.record({ bridge: fc.string(), page: fc.string() });

describe("a proof", () => {
  it("holds for its own key, side and nonces only", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(key, side, nonces),
        fc.tuple(key, side, nonces),
        async ([a, from, given], [b, as, other]) => {
          const proof = await Effect.runPromise(prove(a, from, given));
          const check = (...claim: Parameters<typeof prove>) =>
            Effect.runPromise(isProven(...claim, proof));
          expect(await check(a, from, given)).toBe(true);
          expect(await check(b, from, given)).toBe(a === b);
          expect(await check(a, as, given)).toBe(as === from);
          expect(await check(a, from, other)).toBe(
            other.bridge === given.bridge && other.page === given.page,
          );
        },
      ),
    );
  });

  it("may be any text without harm", async () => {
    await fc.assert(
      fc.asyncProperty(key, nonces, fc.string(), async (a, given, text) => {
        const proven = isProven(a, "page", given, text);
        expect(await Effect.runPromise(proven)).toBe(false);
      }),
    );
  });
});
