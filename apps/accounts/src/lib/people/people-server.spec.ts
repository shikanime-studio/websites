// @vitest-environment node
import type { TestAccounts, TestPerson } from "../projects/projects-fixture";
import {
  FewestLetters,
  FoundPersonSchema,
  InvitedPersonSchema,
} from "@shikanime-studio/app/access/people";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openAccounts } from "../projects/projects-fixture";
import { MostFound, readFindableSince, setFindable } from "./people";
import { peopleHttp } from "./people-server";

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

const ask = (path: string, person = asker.id) =>
  peopleHttp(new Request(`https://accounts.test/api/people${path}`), {
    db: accounts.store.db,
    caller: () =>
      Promise.resolve(
        person ? { app: "sorties", subject: person, token: "token" } : null,
      ),
  });
const find = async (name: string) => {
  const response = await ask(`?${new URLSearchParams({ name }).toString()}`);
  expect(response.status).toBe(200);
  return (await response.json()) as unknown;
};
const readFound = Schema.decodeUnknownSync(Schema.Array(FoundPersonSchema), {
  onExcessProperty: "error",
});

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
          const found = readFound(await find(text));
          const ids = found.map(({ id }) => id);

          expect(ids).not.toContain(asker.id);
          for (const [at, is] of all.entries()) {
            const { id } = people[at]!;
            const canBeFound = is.agrees && is.checked && !is.banned;
            if (!canBeFound) expect(ids).not.toContain(id);
            else if (is.name.includes(text)) expect(ids).toContain(id);

            const invited = await ask(`/${id}`);
            expect(invited.status).toBe(canBeFound ? 200 : 404);
            const answer: unknown = await invited.json();
            if (canBeFound) {
              expect(
                Schema.decodeUnknownSync(InvitedPersonSchema)(answer),
              ).toEqual({ name: is.name, email: people[at]!.email });
            }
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
        expect(readFound(await find(typed)).map(({ id }) => id)).toContain(
          who.id,
        );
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
    expect(readFound(await find("Crowd"))).toHaveLength(MostFound);
    await fc.assert(
      fc.asyncProperty(
        fc.string({ maxLength: FewestLetters - 1 }),
        async (short) => {
          const query = new URLSearchParams({ name: ` ${short} ` });
          expect((await ask(`?${query.toString()}`)).status).toBe(400);
        },
      ),
    );
  });

  it("is refused to an app that they did not allow, or no more", async () => {
    const [other] = people;
    expect((await ask("?name=Crowd", "")).status).toBe(401);
    expect((await ask("?name=Crowd", other!.id)).status).toBe(401);
    await accounts.allow(other!.id, "sorties", [accessScopes.projects]);
    expect((await ask("?name=Crowd", other!.id)).status).toBe(401);
    await accounts.disallow(other!.id, "sorties");
    await accounts.allow(other!.id, "sorties", [accessScopes.people]);
    expect((await ask("?name=Crowd", other!.id)).status).toBe(200);
    await accounts.disallow(other!.id, "sorties");
    expect((await ask("?name=Crowd", other!.id)).status).toBe(401);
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
