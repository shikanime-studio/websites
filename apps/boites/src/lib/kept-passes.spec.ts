import type { KeptPass } from "./kept-passes";
import { Effect, Redacted } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { giveKeptPass, readKeptPass } from "./kept-passes";
import { givePass, Lasts } from "./passes";

const kept: fc.Arbitrary<KeptPass> = fc.record({
  box: fc.uuid(),
  keep: fc.uuid(),
});
const secret = fc.string({ minLength: 1 }).map((text) => Redacted.make(text));

it("opens what it was made for, until it ends", () =>
  fc.assert(
    fc.asyncProperty(
      ...([secret, kept, fc.integer({ min: 0, max: 2 * Lasts })] as const),
      (secret, kept, later) =>
        Effect.gen(function* () {
          const { token, lasts } = yield* giveKeptPass(secret, kept);
          yield* TestClock.adjust(later);
          expect(yield* readKeptPass(secret, token)).toEqual(
            later < lasts ? kept : null,
          );
        }).pipe(
          Effect.provide(TestClock.layer()),
          Effect.scoped,
          Effect.runPromise,
        ),
    ),
  ));

it("is not believed when it was changed, or is a pass for a box", () =>
  fc.assert(
    fc.asyncProperty(secret, kept, fc.nat(), async (secret, kept, at) => {
      const read = (token: string) =>
        Effect.runPromise(readKeptPass(secret, token));
      const { token } = await Effect.runPromise(giveKeptPass(secret, kept));
      const place = at % token.length;
      const other = token[place] === "0" ? "1" : "0";
      const changed = token.slice(0, place) + other + token.slice(place + 1);
      expect(await read(changed)).toBeNull();
      const holder = { app: "fade", box: kept.box, may: "look" } as const;
      const pass = await Effect.runPromise(givePass(secret, holder));
      expect(await read(pass.token)).toBeNull();
      expect(await read(pass.token.replace("pass~", ""))).toBeNull();
    }),
  ));
