import type { PassHolder } from "@shikanime-studio/boites-sdk/boxes";
import { Duration, Effect, Redacted } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { byPass, givePass, readPass } from "./passes";

const holder: fc.Arbitrary<PassHolder> = fc.record({
  app: fc.stringMatching(/^[\w-]{1,64}$/),
  box: fc.uuid(),
  may: fc.constantFrom("look", "change"),
});
const secret = fc.string({ minLength: 1 }).map((text) => Redacted.make(text));
const seconds = fc.integer({ min: 1, max: 1000 });
const minute = { passLasts: Duration.minutes(1) };
const showing = (token: string) =>
  new Headers({ authorization: `Bearer ${token}` });

it("says what it was made for, until it ends", () =>
  fc.assert(
    fc.asyncProperty(
      ...([secret, holder, seconds, seconds] as const),
      (secret, holder, lasting, later) =>
        Effect.gen(function* () {
          const passLasts = Duration.seconds(lasting);
          const { token } = yield* givePass(secret, holder, { passLasts });
          yield* TestClock.adjust(Duration.seconds(later));
          expect(yield* readPass(secret, showing(token))).toEqual(
            later < lasting ? holder : null,
          );
        }).pipe(
          Effect.provide(TestClock.layer()),
          Effect.scoped,
          Effect.runPromise,
        ),
    ),
  ));

it("is not believed when anyone else wrote it", () =>
  fc.assert(
    fc.asyncProperty(
      ...([secret, secret, holder, fc.nat(), fc.string()] as const),
      async (ours, other, holder, at, text) => {
        const read = (token: string) =>
          Effect.runPromise(
            readPass(
              ours,
              new Headers({
                authorization: `Bearer ${token.replaceAll(/[^\w~-]/g, "")}`,
              }),
            ),
          );
        const { token } = await Effect.runPromise(
          givePass(ours, holder, minute),
        );
        const theirs = await Effect.runPromise(givePass(other, holder, minute));
        expect(await read(theirs.token)).toEqual(
          Redacted.value(ours) === Redacted.value(other) ? holder : null,
        );
        const place = at % token.length;
        const changed = `${token.slice(0, place)}${token[place] === "0" ? "1" : "0"}${token.slice(place + 1)}`;
        expect(await read(changed)).toBeNull();
        expect(await read(text)).toBeNull();
      },
    ),
  ));

it("is counted apart from the others", () =>
  fc.assert(
    fc.asyncProperty(secret, holder, async (secret, holder) => {
      const { token } = await Effect.runPromise(
        givePass(secret, holder, minute),
      );
      const asker = byPass(Effect.succeed(secret));
      expect(await asker(showing(token))).toMatch(/^pass /);
      expect(await asker(showing("something"))).toBeNull();
      expect(await asker(new Headers())).toBeNull();
    }),
  ));
