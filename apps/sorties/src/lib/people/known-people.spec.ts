// @vitest-environment node
import { Database } from "@shikanime-studio/platform";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { usual } from "../../testings/policy";
import { knownPeople } from "./known-people";

const PEOPLE = ["ana", "bo", "chi", "dee"] as const;
const someone = fc.constantFrom(...PEOPLE);
const emailOf = (id: string) => `${id}@example.com`;
const outsider = fc
  .stringMatching(/^[a-z]{3,8}$/)
  .map((name) => ({ name, email: `${name}@example.org` }));

const sortie = fc.record({
  photographer: someone,
  client: someone,
  attendees: fc.uniqueArray(someone),
  cast: fc.uniqueArray(someone),
  invited: fc.array(
    fc.oneof(
      outsider,
      someone.map((id) => ({ name: "", email: emailOf(id) })),
    ),
    { maxLength: 3 },
  ),
});
type Sortie = typeof sortie extends fc.Arbitrary<infer T> ? T : never;

async function databaseWith(sorties: readonly Sortie[]) {
  const db = openDatabase();
  const now = new Date(0);
  for (const id of PEOPLE) {
    await db.insert(schema.users).values({
      id,
      name: id.toUpperCase(),
      email: emailOf(id),
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  for (const [at, each] of sorties.entries()) {
    const sortieId = String(at + 1);
    await db.insert(schema.sorties).values({
      id: sortieId,
      title: "Picnic",
      ledBy: each.photographer,
      requestedBy: each.client,
      shareToken: sortieId,
      guests: each.invited,
      createdAt: now,
      updatedAt: now,
    });
    for (const userId of each.attendees) {
      await db
        .insert(schema.sortieAttendees)
        .values({ sortieId, userId, createdAt: now });
    }
    for (const userId of each.cast) {
      await db.insert(schema.sortieCast).values({
        sortieId,
        userId,
        role: "cosplayer",
        createdAt: now,
      });
    }
  }
  return db;
}

describe("knownPeople", () => {
  it("are the guests of one's own sorties, and nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(sortie, { maxLength: 5 }),
        someone,
        async (sorties, me) => {
          const db = await databaseWith(sorties);
          const known = await Effect.runPromise(
            knownPeople(me, usual.people).pipe(
              Effect.provideService(Database.Database, db),
            ),
          );

          const own = sorties.filter(
            (each) => each.photographer === me || each.client === me,
          );
          const joined = new Set(
            own.flatMap(({ attendees, cast, photographer, client }) =>
              [...attendees, ...cast]
                .filter((id) => id !== photographer && id !== client)
                .map(emailOf),
            ),
          );
          const invited = own.flatMap((each) =>
            each.invited.map(({ email }) => email),
          );
          const expected = new Set([...joined, ...invited]);
          expected.delete(emailOf(me));

          expect(known.map(({ email }) => email).sort()).toEqual(
            [...expected].sort(),
          );
          for (const { email, name, hasAccount } of known) {
            // An address that someone typed does not tell whether it has one.
            expect(hasAccount).toBe(joined.has(email));
            if (hasAccount) expect(emailOf(name.toLowerCase())).toBe(email);
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
