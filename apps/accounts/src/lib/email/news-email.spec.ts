// @vitest-environment node
import type { NewsWords } from "@shikanime-studio/accounts-sdk/news";
import type { Email } from "@shikanime-studio/email";
import type { Arrived } from "../news";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { Mailer } from "@shikanime-studio/email";
import { Effect, Layer, Redacted, Ref } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { users } from "../../schema";
import { openDatabase } from "../database-fixture";
import { readEmailNews, setEmailNews, stopEmailNews } from "./choice";
import { chooseEmailNews, emailNews, mostEmails } from "./news-email";
import { unsubscribeLinks } from "./unsubscribe-link";

const Day = 24 * 60 * 60 * 1000;
const start = Date.UTC(2027, 0, 1);
const site = "https://accounts.example";
const unsubscribing = unsubscribeLinks(Redacted.make("a secret"));
const people = ["ann", "ben", "cleo"] as const;
type Person = (typeof people)[number];
const addressOf = (person: Person) => `${person}@example.com`;

const language = fc.constantFrom(...languages.map(({ code }) => code));
const choice = fc.record({
  verified: fc.boolean(),
  state: fc.constantFrom("on" as const, "off" as const, null),
  language,
});
const choices = fc.record({ ann: choice, ben: choice, cleo: choice });
type Choices = typeof choices extends fc.Arbitrary<infer C> ? C : never;

const said = fc.record({
  title: fc.string({ minLength: 1 }),
  body: fc.string({ minLength: 1 }),
});
const words: fc.Arbitrary<NewsWords> = fc.record({
  en: said,
  fr: said,
  ja: said,
});

async function accounts(choices: Choices) {
  const db = openDatabase();
  const dates = { createdAt: new Date(start), updatedAt: new Date(start) };
  await db.insert(users).values(
    people.map((id) => ({
      id,
      name: id,
      email: addressOf(id),
      emailVerified: choices[id].verified,
      ...dates,
    })),
  );
  for (const id of people) {
    const { state, language } = choices[id];
    if (state !== null)
      await setEmailNews(db, id, { state, language }, new Date(start));
  }
  return db;
}

/** Tells it at a time, and gives the emails that went out. */
const told = (
  db: Awaited<ReturnType<typeof accounts>>,
  arrived: readonly Arrived[],
  now = 0,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* TestClock.setTime(start + now);
      const sent = yield* Ref.make<readonly Email.Email[]>([]);
      yield* emailNews(db, "transfert", arrived, { site, unsubscribing }).pipe(
        Effect.provide(Mailer.layerMemory(sent)),
      );
      return yield* Ref.get(sent);
    }).pipe(Effect.provide(TestClock.layer())),
  );

const everyoneOn: Choices = {
  ann: { verified: true, state: "on", language: "en" },
  ben: { verified: true, state: "on", language: "fr" },
  cleo: { verified: true, state: "on", language: "ja" },
};

describe("news by email", () => {
  it("goes to who asked for it, at their own address and in their language", async () => {
    await fc.assert(
      fc.asyncProperty(
        choices,
        fc.uniqueArray(fc.constantFrom(...people)),
        words,
        async (choices, to, words) => {
          const db = await accounts(choices);
          const sent = await told(
            db,
            to.map((userId) => ({ id: `news-${userId}`, userId, words })),
          );
          const readers = to.filter(
            (one) => choices[one].verified && choices[one].state === "on",
          );
          expect(sent.map((one) => one.to).sort()).toEqual(
            readers.map(addressOf).sort(),
          );
          for (const person of readers) {
            const email = sent.find(({ to }) => to === addressOf(person));
            const { title, body } = words[choices[person].language];
            expect(email?.subject).toBe(`Transfert: ${title}`);
            expect(email?.text).toContain(body);
            expect(email?.text).toContain(`${site}/news/news-${person}`);
            const token = email?.unsubscribe?.split("/").at(-1) ?? "";
            expect(unsubscribing.ownerOf(token)).toBe(person);
            // Nobody learns who else was told.
            for (const other of people)
              if (other !== person)
                expect(JSON.stringify(email)).not.toContain(addressOf(other));
          }
        },
      ),
    );
  });

  it("goes once a day for the same news, and stops at the limit", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.nat(30), { maxLength: 40 }),
        words,
        async (ids, words) => {
          const db = await accounts(everyoneOn);
          const once = async (now: number) => {
            let count = 0;
            for (const id of ids) {
              const arrived = { id: String(id), userId: "ann", words };
              count += (await told(db, [arrived], now)).length;
            }
            return count;
          };
          const expected = Math.min(new Set(ids).size, mostEmails);
          expect(await once(0)).toBe(expected);
          expect(await once(Day + 1000)).toBe(expected);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("ends with the link of the email, for that person alone", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...people),
        words,
        async (person, words) => {
          const db = await accounts(everyoneOn);
          await stopEmailNews(db, person);
          const sent = await told(
            db,
            people.map((userId) => ({ id: userId, userId, words })),
          );
          expect(sent.map((one) => one.to).sort()).toEqual(
            people.filter((one) => one !== person).map(addressOf),
          );
          expect(await readEmailNews(db, person)).toEqual({
            state: "off",
            language: everyoneOn[person].language,
            address: "verified",
          });
        },
      ),
    );
  });

  it("never fails who tells it, and lets the others have theirs", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...people),
        words,
        fc.constantFrom("Refused" as const, "Unavailable" as const),
        async (unlucky, words, why) => {
          const db = await accounts(everyoneOn);
          const sent: string[] = [];
          const service = Layer.succeed(Mailer.Mailer, {
            send: ({ to }) =>
              to === addressOf(unlucky)
                ? Effect.fail(new Mailer[why]({ code: "E" }))
                : Effect.sync(() => void sent.push(to)),
          });
          await Effect.runPromise(
            emailNews(
              db,
              "sorties",
              people.map((userId) => ({ id: userId, userId, words })),
              { site, unsubscribing },
            ).pipe(Effect.provide(service)),
          );
          expect(sent).toHaveLength(people.length - 1);
          // What did not go can still go.
          const again = await told(db, [
            { id: unlucky, userId: unlucky, words },
          ]);
          expect(again).toHaveLength(1);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("turns on only when a first email went out, and off without one", async () => {
    const outcome = fc.constantFrom("sent", "Refused", "Unavailable");
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        language,
        outcome,
        async (verified, language, outcome) => {
          const nobody = { verified, state: null, language };
          const db = await accounts({ ann: nobody, ben: nobody, cleo: nobody });
          const sent: Email.Email[] = [];
          const service = Layer.succeed(Mailer.Mailer, {
            send: (email) =>
              outcome === "Refused"
                ? Effect.fail(new Mailer.Refused({ code: "E" }))
                : outcome === "Unavailable"
                  ? Effect.fail(new Mailer.Unavailable({ code: "E" }))
                  : Effect.sync(() => void sent.push(email)),
          });
          const choose = (state: "off" | "on") =>
            Effect.runPromise(
              chooseEmailNews(
                db,
                "ann",
                { state, language },
                { site, unsubscribing },
              ).pipe(
                Effect.as("done"),
                Effect.catch(({ _tag }) => Effect.succeed(_tag)),
                Effect.provide(service),
              ),
            );
          const isOn = verified && outcome === "sent";
          expect(await choose("on")).toBe(
            isOn
              ? "done"
              : verified && outcome === "Unavailable"
                ? "EmailUnavailable"
                : "AddressRefused",
          );
          expect((await readEmailNews(db, "ann")).state).toBe(
            isOn ? "on" : "off",
          );
          expect(sent.map(({ to }) => to)).toEqual(
            isOn ? [addressOf("ann")] : [],
          );
          // Another language, or the end of it, is no reason to write.
          if (isOn) expect(await choose("on")).toBe("done");
          expect(await choose("off")).toBe("done");
          expect(sent).toHaveLength(isOn ? 1 : 0);
          expect((await readEmailNews(db, "ann")).state).toBe("off");
        },
      ),
    );
  });
});
