import type { Taken } from "@shikanime-studio/accounts-sdk/credit";
import type { Platform } from "../../testings/platform";
import {
  Credit,
  CreditClosed,
  NotEnoughCredit,
} from "@shikanime-studio/accounts-sdk/credit";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startPlatform } from "../../testings/platform";
import { newPerson, storeOf } from "../../testings/stores";
import { chargeRoom } from "./charge";

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

/** How Accounts answers for someone. */
const refusals = {
  pays: null,
  closed: new CreditClosed(),
  poor: new NotEnoughCredit({ leftMicros: 0, costMicros: 1 }),
  away: new AppAway({ cause: "a test" }),
};
const answer = fc.constantFrom(
  ...(["pays", "closed", "poor", "away"] as const),
);

/** Accounts, as far as this asks it: a key counts once. */
const accountsOf = (answers: ReadonlyMap<string, keyof typeof refusals>) => {
  const taken = new Map<string, Taken>();
  const credit: (typeof Credit)["Service"] = {
    of: () => Effect.succeed({ leftMicros: 0 }),
    take: (use) => {
      const refusal = refusals[answers.get(use.person) ?? "closed"];
      if (refusal) return Effect.fail(refusal);
      const id = `${use.person}/${use.key}`;
      if (!taken.has(id)) taken.set(id, use);
      return Effect.succeed({ leftMicros: 0 });
    },
    giveBack: () => Effect.void,
  };
  return { credit, taken };
};

const keepBytes = (person: string, used: number) =>
  platform.env.DB.prepare("update person set used_bytes = ? where id = ?")
    .bind(used, person)
    .run();

it("takes a day of what is past the free part, once, from who can pay", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.record({ used: fc.nat({ max: 100 }), answer }), {
        minLength: 1,
        maxLength: 5,
      }),
      fc.nat({ max: 100 }),
      async (kept, quota) => {
        await platform.env.DB.prepare("update person set used_bytes = 0").run();
        const people: { id: string; used: number; answer: string }[] = [];
        const answers = new Map<string, keyof typeof refusals>();
        for (const { used, answer } of kept) {
          const id = await newPerson(platform);
          await keepBytes(id, used);
          answers.set(id, answer);
          people.push({ id, used, answer });
        }
        const { credit, taken } = accountsOf(answers);
        const charge = Effect.provideService(
          chargeRoom(storeOf(platform, { quota })),
          Credit,
          credit,
        );
        const paying = people.filter(
          ({ used, answer }) => used > quota && answer === "pays",
        );
        expect(await Effect.runPromise(charge)).toBe(paying.length);
        await Effect.runPromise(charge);
        const units = new Map<string, number>();
        for (const use of taken.values()) units.set(use.person, use.units);
        expect(units).toEqual(
          new Map(paying.map(({ id, used }) => [id, used - quota])),
        );
        expect(taken.size).toBe(paying.length);
      },
    ),
    { numRuns: 25 },
  );
}, 60_000);

it("asks as many in one go as was decided, those with the most first", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uniqueArray(fc.integer({ min: 1, max: 1000 }), {
        minLength: 1,
        maxLength: 5,
      }),
      fc.integer({ min: 1, max: 6 }),
      async (kept, mostCharged) => {
        await platform.env.DB.prepare("update person set used_bytes = 0").run();
        const answers = new Map<string, keyof typeof refusals>();
        for (const used of kept) {
          const id = await newPerson(platform);
          await keepBytes(id, used);
          answers.set(id, "pays");
        }
        const { credit, taken } = accountsOf(answers);
        const store = storeOf(platform, { quota: 0, policy: { mostCharged } });
        await Effect.runPromise(
          Effect.provideService(chargeRoom(store), Credit, credit),
        );
        expect(Array.from(taken.values(), ({ units }) => units)).toEqual(
          kept.toSorted((one, other) => other - one).slice(0, mostCharged),
        );
      },
    ),
    { numRuns: 15 },
  );
}, 60_000);
