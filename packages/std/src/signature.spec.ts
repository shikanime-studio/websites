import type { Signed } from "./signature";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isSigned, sign } from "./signature";

const text = fc.string({ minLength: 1 });
const signed: fc.Arbitrary<Signed> = fc.tuple(
  text,
  fc.option(text, { nil: null }),
);

it("is believed for what it was made for, and for nothing else", async () => {
  await fc.assert(
    fc.asyncProperty(
      ...[text, text, signed, signed, fc.string()],
      async (secret, other, mine, theirs, anything) => {
        const signature = await Effect.runPromise(
          sign(Redacted.make(secret), mine),
        );
        expect(
          await Effect.runPromise(
            isSigned(Redacted.make(secret), mine, signature),
          ),
        ).toBe(true);
        expect(
          await Effect.runPromise(
            isSigned(Redacted.make(other), mine, signature),
          ),
        ).toBe(other === secret);
        expect(
          await Effect.runPromise(
            isSigned(Redacted.make(secret), theirs, signature),
          ),
        ).toBe(JSON.stringify(theirs) === JSON.stringify(mine));
        expect(
          await Effect.runPromise(
            isSigned(Redacted.make(secret), mine, anything),
          ),
        ).toBe(anything === signature);
      },
    ),
  );
});
