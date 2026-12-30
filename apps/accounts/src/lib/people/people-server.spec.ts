// @vitest-environment node
import type { RpcGroup } from "effect/rpc";
import type { TestAccounts, TestPerson } from "../projects/projects-fixture";
import { AppAway, askApp } from "@shikanime-studio/app/access/ask";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import {
  FewestLetters,
  NobodyFound,
  peoplePath,
  PeopleRpcs,
} from "@shikanime-studio/app/access/people";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { Effect, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openAccounts } from "../projects/projects-fixture";
import { MostFound, readFindableSince, setFindable } from "./people";
import { answerPeople } from "./people-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 120_000 });

/**
 * What an app asks, against a model of who agreed to be found. Only the
 * signature of Accounts is made up: that it is checked is shown beside
 * `callersOf`.
 */

const People = 5;
let accounts: TestAccounts;
let asker: TestPerson;
let people: TestPerson[];

beforeAll(async () => {
  accounts = await openAccounts();
  asker = await accounts.newPerson();
  people = [];
  for (let at = 0; at < People; at++) people.push(await accounts.newPerson());
  await accounts.allow(asker.id, "sorties", [accessScopes.people]);
}, 60_000);
afterAll(() => accounts.dispose());

/** Another app, whose requests go straight to the server that is tested. */
const ask = <A, E>(
  use: Parameters<typeof askApp<PeopleCalls, A, E>>[2],
  person = asker.id,
) =>
  askApp(
    PeopleRpcs,
    { url: `https://accounts.test${peoplePath}`, token: "token", within: 9000 },
    use,
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerPeople(new Request(input, init), {
        db: accounts.store.db,
        caller: () =>
          Promise.resolve(
            person ? { app: "sorties", subject: person, token: "token" } : null,
          ),
      }),
    ),
    Effect.result,
    Effect.runPromise,
  );
type PeopleCalls = RpcGroup.Rpcs<typeof PeopleRpcs>;

const search = (name: string, person?: string) =>
  ask((accounts) => accounts.find({ name }), person);
const invite = (person: string) =>
  ask((accounts) => accounts.invite({ person }));
const find = async (name: string) => Result.getOrThrow(await search(name));

interface Someone {
  name: string;
  agrees: boolean;
  checked: boolean;
  banned: boolean;
}
const name = fc
  .array(
    fc.constantFrom("élo", "Élo", "Mi", "na", "蒼", "井", "O'", "%", "_"),
    {
      minLength: 2,
      maxLength: 4,
    },
  )
  .map((parts) => parts.join(""));
const someone: fc.Arbitrary<Someone> = fc.record({
  name,
  agrees: fc.boolean(),
  checked: fc.boolean(),
  banned: fc.boolean(),
});

const become = async (who: TestPerson, is: Someone) => {
  await accounts.query(
    "update user set name = ?, email_verified = ?, banned = ? where id = ?",
    is.name,
    Number(is.checked),
    Number(is.banned),
    who.id,
  );
  await Effect.runPromise(
    setFindable(accounts.store.db, who.id, is.agrees ? new Date() : null),
  );
};

describe("finding people by their name", () => {
  it("finds who agreed to it, and nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(someone, { minLength: People, maxLength: People }),
        someone,
        fc.nat(People - 1),
        async (all, me, wanted) => {
          for (const [at, is] of all.entries()) await become(people[at]!, is);
          await become(asker, me);
          const text = all[wanted]!.name;
          const found = await find(text);
          const ids = found.map(({ id }) => id);

          expect(ids).not.toContain(asker.id);
          for (const [at, is] of all.entries()) {
            const { id } = people[at]!;
            const canBeFound = is.agrees && is.checked && !is.banned;
            if (!canBeFound) expect(ids).not.toContain(id);
            else if (is.name.includes(text)) expect(ids).toContain(id);

            expect(await invite(id)).toEqual(
              canBeFound
                ? Result.succeed({ name: is.name, email: people[at]!.email })
                : Result.fail(new NobodyFound()),
            );
          }
          for (const person of found) {
            expect(person.name.toLowerCase()).toContain(text.toLowerCase());
          }
        },
      ),
      { numRuns: 40 },
    );
  });

  it("finds a name however its letters are written", async () => {
    const who = people[0]!;
    for (const written of ["Élodie Martin", "élodie martin"]) {
      await become(who, {
        name: written,
        agrees: true,
        checked: true,
        banned: false,
      });
      for (const typed of ["élodie", "Élodie", "ÉLODIE MARTIN", "mart"]) {
        expect((await find(typed)).map(({ id }) => id)).toContain(who.id);
      }
    }
  });

  it("answers with a few at most, and to nothing too short", async () => {
    for (let at = 0; at <= MostFound; at++) {
      await become(await accounts.newPerson(), {
        name: `Crowd ${String(at)}`,
        agrees: true,
        checked: true,
        banned: false,
      });
    }
    expect(await find("Crowd")).toHaveLength(MostFound);
    await fc.assert(
      fc.asyncProperty(
        fc.string({ maxLength: FewestLetters - 1 }),
        async (short) => {
          const answer = await search(` ${short} `);
          expect(Result.isFailure(answer) && answer.failure).toBeInstanceOf(
            AppAway,
          );
        },
      ),
    );
  });

  it("is refused to an app that they did not allow, or no more", async () => {
    const refused = Result.fail(new NotAuthorized());
    const { id } = people[1]!;
    expect(await search("Crowd", "")).toEqual(refused);
    expect(await search("Crowd", id)).toEqual(refused);
    await accounts.allow(id, "sorties", [accessScopes.projects]);
    expect(await search("Crowd", id)).toEqual(refused);
    await accounts.disallow(id, "sorties");
    await accounts.allow(id, "sorties", [accessScopes.people]);
    expect(Result.isSuccess(await search("Crowd", id))).toBe(true);
    await accounts.disallow(id, "sorties");
    expect(await search("Crowd", id)).toEqual(refused);
  });
});

describe("agreeing to be found", () => {
  // The database keeps whole seconds.
  const seconds = fc
    .integer({ min: 0, max: 4_102_444_800 })
    .map((second) => new Date(second * 1000));

  it("is off for someone new, and what they chose last", async () => {
    const { db } = accounts.store;
    const { id } = await accounts.newPerson();
    expect(await Effect.runPromise(readFindableSince(db, id))).toBeNull();
    await fc.assert(
      fc.asyncProperty(fc.option(seconds), async (since) => {
        await Effect.runPromise(setFindable(db, id, since));
        expect(await Effect.runPromise(readFindableSince(db, id))).toEqual(
          since,
        );
      }),
      { numRuns: 20 },
    );
  });
});
