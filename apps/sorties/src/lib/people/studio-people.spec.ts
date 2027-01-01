// @vitest-environment node
import { NobodyFound } from "@shikanime-studio/accounts-sdk/people";
import { Database } from "@shikanime-studio/platform";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import {
  AccountsAway,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { Cause, Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { usual } from "../../testings/policy";
import { findPeople, invitePerson, StudioPeople } from "./studio-people";

const word = fc.stringMatching(/^[a-z]{2,8}$/);
/** Someone in Accounts, who may use Sorties, and may be known to `me`. */
const person = fc.record({
  id: fc.uuid(),
  name: word,
  tie: fc.constantFrom("none", "stranger", "attendee", "guest"),
});
const persons = fc.uniqueArray(person, {
  maxLength: 5,
  selector: ({ id }) => id,
});
type Person = typeof person extends fc.Arbitrary<infer T> ? T : never;

const emailOf = ({ id }: Person) => `${id}@example.com`;
const now = new Date(0);
const dates = { createdAt: now, updatedAt: now };

async function databaseWith(people: readonly Person[], isConnected = true) {
  const db = openDatabase();
  const join = async (userId: string, person: string, email: string) => {
    await db.insert(schema.users).values({
      id: userId,
      name: person,
      email,
      emailVerified: true,
      ...dates,
    });
    await db.insert(schema.accounts).values({
      id: `accounts-${userId}`,
      accountId: person,
      providerId: "accounts",
      userId,
      ...dates,
    });
  };
  await join("me", "me-in-accounts", "me@example.com");
  if (isConnected) {
    await db.insert(schema.accounts).values({
      id: "permission",
      accountId: "me-in-accounts",
      providerId: accessProviderOf("people"),
      userId: "me",
      ...dates,
    });
  }
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Picnic",
    kind: "outing",
    ledBy: "me",
    requestedBy: "me",
    shareToken: "token",
    guests: people
      .filter(({ tie }) => tie === "guest")
      .map((each) => ({ name: each.name, email: emailOf(each) })),
    ...dates,
  });
  for (const each of people) {
    if (each.tie === "none") continue;
    await join(`user-${each.id}`, each.id, emailOf(each));
    if (each.tie === "attendee") {
      await db
        .insert(schema.sortieAttendees)
        .values({ sortieId: "1", userId: `user-${each.id}`, createdAt: now });
    }
  }
  return db;
}

const accountsWith = (
  people: readonly Person[],
  refusal?: NotConnected | AccountsAway,
) =>
  Layer.succeed(StudioPeople, {
    find: () =>
      refusal
        ? Effect.fail(refusal)
        : Effect.succeed(
            people.map(({ id, name }) => ({ id, name, image: null })),
          ),
    invite: (_, id) => {
      const found = people.find((each) => each.id === id);
      if (refusal) return Effect.fail(refusal);
      return found
        ? Effect.succeed({
            name: ` ${found.name} `,
            email: emailOf(found).toUpperCase(),
          })
        : Effect.fail(new NobodyFound());
    },
  });

async function refusalOf<A, E>(
  effect: Effect.Effect<A, E, Database.Database | StudioPeople>,
  layer: Layer.Layer<Database.Database | StudioPeople>,
) {
  const exit = await Effect.runPromiseExit(Effect.provide(effect, layer));
  return Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
}

describe("findPeople", () => {
  it("tells an address only to who has it already", async () => {
    await fc.assert(
      fc.asyncProperty(persons, word, async (people, name) => {
        const db = await databaseWith(people);
        const found = await Effect.runPromise(
          findPeople("me", { name, ...usual.people }).pipe(
            Effect.provide(accountsWith(people)),
            Effect.provideService(Database.Database, db),
          ),
        );
        expect(found).toEqual(
          people.map((each) => ({
            id: each.id,
            name: each.name,
            image: null,
            email:
              each.tie === "attendee" || each.tie === "guest"
                ? emailOf(each)
                : null,
          })),
        );
      }),
      { numRuns: 25 },
    );
  });
});

describe("invitePerson", () => {
  it("gives the name and address of who was picked", async () => {
    await fc.assert(
      fc.asyncProperty(person, async (picked) => {
        const db = await databaseWith([]);
        const layer = Layer.merge(
          accountsWith([picked]),
          Layer.succeed(Database.Database, db),
        );
        expect(
          await Effect.runPromise(
            Effect.provide(invitePerson("me", picked.id), layer),
          ),
        ).toEqual({ name: picked.name, email: emailOf(picked) });
        expect(
          await refusalOf(invitePerson("me", "nobody"), layer),
        ).toBeInstanceOf(NobodyFound);
      }),
      { numRuns: 10 },
    );
  });
});

describe("when Accounts can't be asked", () => {
  it("says whether it is for the person to allow it", async () => {
    const cases = [
      { isConnected: false, refusal: undefined, expected: NotConnected },
      {
        isConnected: true,
        refusal: new NotConnected(),
        expected: NotConnected,
      },
      {
        isConnected: true,
        refusal: new AccountsAway({ cause: "away" }),
        expected: AccountsAway,
      },
    ];
    for (const { isConnected, refusal, expected } of cases) {
      const layer = Layer.merge(
        accountsWith([], refusal),
        Layer.succeed(Database.Database, await databaseWith([], isConnected)),
      );
      expect(
        await refusalOf(
          findPeople("me", { name: "ana", ...usual.people }),
          layer,
        ),
      ).toBeInstanceOf(expected);
      expect(await refusalOf(invitePerson("me", "ana"), layer)).toBeInstanceOf(
        expected,
      );
    }
  });
});
