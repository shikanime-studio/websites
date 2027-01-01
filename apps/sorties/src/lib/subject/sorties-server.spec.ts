// @vitest-environment node
import type { Database } from "@shikanime-studio/platform";
import type { Caller } from "@shikanime-studio/sdk/caller";
import { askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import {
  aboutPath,
  AboutRpcs,
  MostSorties,
} from "@shikanime-studio/sorties-sdk/about";
import { Effect, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { answerSorties } from "./sorties-server";

const now = new Date(0);
const dates = { createdAt: now, updatedAt: now };
const people: readonly string[] = ["ana", "bo", "chi"];
const keys: readonly string[] = ["expo-2027", "fair-2028"];
const inAccounts = (person: string) => `${person}-in-accounts`;

const sortie = fc.record({
  title: fc.string(),
  runBy: fc.constantFrom(...people),
  askedBy: fc.constantFrom(...people),
  joined: fc.uniqueArray(fc.constantFrom(...people)),
  cast: fc.uniqueArray(fc.constantFrom(...people)),
  about: fc.uniqueArray(fc.constantFrom(...keys)),
  date: fc.option(fc.constantFrom("2027-01-02", "2027-07-08T10:30")),
  place: fc.option(fc.string()),
});
type Sortie = typeof sortie extends fc.Arbitrary<infer T> ? T : never;

async function databaseWith(sorties: readonly Sortie[]): Promise<Database.Db> {
  const db = openDatabase();
  for (const id of people) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    });
    await db.insert(schema.accounts).values({
      id: `accounts-${id}`,
      accountId: inAccounts(id),
      providerId: "accounts",
      userId: id,
      ...dates,
    });
  }
  for (const [at, each] of sorties.entries()) {
    const sortieId = `s${at}`;
    await db.insert(schema.sorties).values({
      id: sortieId,
      title: each.title,
      ledBy: each.runBy,
      requestedBy: each.askedBy,
      shareToken: sortieId,
      startsLocal: each.date,
      locationName: each.place,
      ...dates,
    });
    for (const userId of each.joined) {
      await db.insert(schema.sortieAttendees).values({ sortieId, userId });
    }
    for (const userId of each.cast) {
      await db
        .insert(schema.sortieCast)
        .values({ sortieId, userId, role: "assistant", createdAt: now });
    }
    for (const key of each.about) {
      await db
        .insert(schema.sortieSubjects)
        .values({ sortieId, app: "reiya", key });
    }
  }
  return db;
}

/** Another app, whose requests go straight to the server that is tested. */
const ask = (db: Database.Db, key: string, caller: Caller | null) =>
  askApp(
    AboutRpcs,
    { url: `https://sorties.test${aboutPath}`, token: "token", within: 9000 },
    (sorties) => sorties.about({ key }),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerSorties(new Request(input, init), {
        db,
        callerOf: () => Effect.succeed(caller),
      }),
    ),
    Effect.result,
    Effect.runPromise,
  );
const callerOf = (app: string, person: string): Caller => ({
  app,
  subject: inAccounts(person),
  token: "token",
});

const onIt = (each: Sortie) =>
  new Set([each.runBy, each.askedBy, ...each.joined, ...each.cast]);

describe("the sorties about something in another app", () => {
  it("are those that the person is on, whoever else has some", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(sortie, { maxLength: 8 }),
        fc.constantFrom(...people),
        fc.constantFrom(...keys, "unknown"),
        async (all, person, key) => {
          const db = await databaseWith(all);
          const told = Result.getOrThrow(
            await ask(db, key, callerOf("reiya", person)),
          );
          const expected = all.flatMap((each, at) =>
            each.about.includes(key) && onIt(each).has(person)
              ? [
                  {
                    title: each.title,
                    path: `/s/s${at}`,
                    startsLocal: each.date,
                    place: each.place,
                    peopleCount: onIt(each).size,
                  },
                ]
              : [],
          );
          const byPath = (a: { path: string }, b: { path: string }) =>
            a.path.localeCompare(b.path);
          expect(told.toSorted(byPath)).toEqual(expected.toSorted(byPath));
          // Those without a date come last.
          const undated = told.findIndex(
            ({ startsLocal }) => startsLocal === null,
          );
          if (undated !== -1) {
            expect(
              told
                .slice(undated)
                .every(({ startsLocal }) => startsLocal === null),
            ).toBe(true);
          }
        },
      ),
      { numRuns: 30 },
    );
  });

  it("are for the app that has the thing, and who is known here", async () => {
    const mine: Sortie = {
      title: "Mine",
      runBy: "ana",
      askedBy: "ana",
      joined: [],
      cast: [],
      about: ["expo-2027"],
      date: null,
      place: null,
    };
    const db = await databaseWith(
      Array.from(Array.from({ length: 14 }).keys(), () => mine),
    );
    expect(
      Result.getOrThrow(await ask(db, "expo-2027", callerOf("reiya", "ana"))),
    ).toHaveLength(MostSorties);
    await fc.assert(
      fc.asyncProperty(fc.stringMatching(/^[a-z]{1,8}$/), async (other) => {
        fc.pre(other !== "reiya" && !people.includes(other));
        for (const caller of [callerOf(other, "ana"), callerOf("reiya", other)])
          expect(Result.getOrThrow(await ask(db, "expo-2027", caller))).toEqual(
            [],
          );
      }),
      { numRuns: 20 },
    );
    expect(await ask(db, "expo-2027", null)).toEqual(
      Result.fail(new NotAuthorized()),
    );
  });
});
