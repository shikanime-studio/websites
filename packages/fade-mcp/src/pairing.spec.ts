import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isProven, makeCode, prove, readCode, showCode } from "./pairing";

const run = Effect.runSync;
const code = fc.noShrink(fc.constant(null).map(() => run(makeCode)));
const side = fc.constantFrom("bridge" as const, "page" as const);
const nonces = fc.record({ bridge: fc.string(), page: fc.string() });

describe("the pairing code", () => {
  it("is read back however it is written down", async () => {
    await fc.assert(
      fc.property(code, fc.boolean(), (made, isLower) => {
        const shown = showCode(made);
        expect(shown).toMatch(/^(?:[0-9A-Z]{4}-){3}[0-9A-Z]{4}$/);
        expect(readCode(isLower ? ` ${shown.toLowerCase()} ` : made)).toBe(
          made,
        );
      }),
    );
  });

  it("takes letters that look alike for each other, and nothing else", async () => {
    expect(readCode("OIL0-0000-0000-0000")).toBe("0110000000000000");
    await fc.assert(
      fc.property(fc.string(), (text) => {
        const read = readCode(text);
        expect(read === null || readCode(read) === read).toBe(true);
      }),
    );
    expect(readCode("ABCD")).toBeNull();
  });
});

describe("a proof", () => {
  it("holds for its own code, side and nonces only", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(code, side, nonces),
        fc.tuple(code, side, nonces),
        async ([a, from, given], [b, as, other]) => {
          const proof = await Effect.runPromise(prove(a, from, given));
          const check = (...claim: Parameters<typeof prove>) =>
            Effect.runPromise(isProven(...claim, proof));
          expect(await check(a, from, given)).toBe(true);
          expect(await check(b, from, given)).toBe(false);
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
      fc.asyncProperty(code, nonces, fc.string(), async (a, given, text) => {
        const proven = isProven(a, "page", given, text);
        expect(await Effect.runPromise(proven)).toBe(false);
      }),
    );
  });
});
