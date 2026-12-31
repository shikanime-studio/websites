// @vitest-environment node
import type { TestDatabase, TestPerson } from "./projects-fixture";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acceptInvitation, invite, listInvitations } from "./invitations";
import { openDatabase } from "./projects-fixture";
import { getProject, listWithPeople, makeProject } from "./shared-projects";

let fade: TestDatabase;
let people: readonly TestPerson[];
beforeAll(async () => {
  fade = await openDatabase();
  people = await Promise.all([1, 2, 3].map(() => fade.newPerson()));
}, 60_000);
afterAll(() => fade.dispose());

const run = Effect.runPromise;
const who = fc.nat({ max: 2 });

describe("the projects of someone", () => {
  it("come with the same people as each of them by itself", async () => {
    await fc.assert(
      fc.asyncProperty(who, fc.uniqueArray(who), async (owner, guests) => {
        const [host] = people.slice(owner);
        const { id } = await run(makeProject(fade.db, host!, { name: "One" }));
        for (const guest of guests.filter((guest) => guest !== owner)) {
          const { email } = people[guest]!;
          await run(invite(fade.db, host!, id, { email, role: "viewer" }));
          for (const { id } of await run(
            listInvitations(fade.db, people[guest]!),
          )) {
            await run(acceptInvitation(fade.db, people[guest]!, id));
          }
        }
        for (const person of people) {
          const all = await run(listWithPeople(fade.db, person));
          const single = await Promise.all(
            all.map(({ id }) => run(getProject(fade.db, person, id))),
          );
          expect(all).toEqual(single);
        }
      }),
      { numRuns: 8 },
    );
  }, 60_000);
});
