import type { BoxMember } from "@shikanime-studio/boites-sdk/people";
import { MaySchema } from "@shikanime-studio/boites-sdk/people";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { RememberedFor, remembering } from "./remembering";

const member = fc.record<BoxMember>({
  owner: fc.constant("owner"),
  may: fc.constantFrom(...MaySchema.literals),
});

it("asks again for who was not let in, and for others after a while", () =>
  fc.assert(
    fc.asyncProperty(
      fc.array(
        fc.record({
          person: fc.constantFrom("a", "b"),
          now: fc.option(member),
          wait: fc.integer({ min: 0, max: RememberedFor }),
        }),
      ),
      (steps) => {
        let answer: BoxMember | null = null;
        const people = remembering({
          memberOf: () => Effect.sync(() => answer),
          gone: () => Effect.succeed([]),
        });
        const known = new Map<string, { member: BoxMember; until: number }>();
        let time = 0;
        return Effect.runPromise(
          Effect.gen(function* () {
            for (const { person, now, wait } of steps) {
              answer = now;
              yield* TestClock.adjust(wait);
              time += wait;
              const before = known.get(person);
              const isKnown = before !== undefined && before.until > time;
              const expected = isKnown ? before.member : now;
              expect(yield* people.memberOf("box", person)).toEqual(expected);
              if (!isKnown && now) {
                known.set(person, { member: now, until: time + RememberedFor });
              }
            }
          }).pipe(Effect.provide(TestClock.layer())),
        );
      },
    ),
  ));
