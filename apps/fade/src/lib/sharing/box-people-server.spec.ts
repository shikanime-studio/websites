// @vitest-environment node
import type { ProjectRole } from "@shikanime-studio/fade-sdk/roles";
import type { TestDatabase } from "./projects-fixture";
import * as People from "@shikanime-studio/boites-sdk/people";
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";
import { Effect, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { answerBoxPeople } from "./box-people-server";
import { openDatabase } from "./projects-fixture";
import { deleteProject, makeProject, putPerson } from "./shared-projects";

vi.setConfig({ testTimeout: 120_000 });

/** Boites asks here as it does online. Only who signs its token is made up. */

let fade: TestDatabase;
beforeAll(async () => {
  fade = await openDatabase();
}, 60_000);
afterAll(() => fade.dispose());

const run = <A, E>(effect: Effect.Effect<A, E>, isKnown = true) =>
  Effect.runPromise(
    Effect.provideService(effect, FetchHttpClient.Fetch, (input, init) => {
      const request = new Request(input, init);
      if (new URL(request.url).origin === "https://accounts.test") {
        return Promise.resolve(
          Response.json({ access_token: "signed", expires_in: 600 }),
        );
      }
      return answerBoxPeople(request, {
        db: fade.db,
        appOf: (headers) =>
          Effect.succeed(
            isKnown && headers.get("authorization") === "Bearer signed"
              ? "boites"
              : null,
          ),
      });
    }),
  );
const newPeople = () =>
  People.make({
    accounts: {
      accountsSite: "https://accounts.test",
      clientId: "boites",
      clientSecret: Effect.succeed(Redacted.make("secret")),
    },
    access: "fade-boxes",
    site: "https://fade.test",
  });

const asker = (person: string) => ({
  ...{ person, app: null, name: person, image: null },
});

it("says what each person may do, by their role alone", () =>
  fc.assert(
    fc.asyncProperty(
      fc.array(fc.constantFrom("editor" as const, "viewer" as const), {
        maxLength: 4,
      }),
      async (roles) => {
        const owner = crypto.randomUUID();
        const { id } = await run(
          makeProject(fade.db, asker(owner), { name: "Ours" }),
        );
        const inside: Array<[string, ProjectRole]> = [[owner, "owner"]];
        for (const role of roles) {
          const person = crypto.randomUUID();
          const guest = { id: person, name: "Guest", image: null, role };
          await run(putPerson(fade.db, asker(owner), id, guest));
          inside.push([person, role]);
        }
        const people = newPeople();
        for (const [person, role] of inside) {
          const member = await run(people.memberOf(id, person));
          expect(member?.owner).toBe(owner);
          for (const [needed, action] of [
            ["look", "read"],
            ["add", "add"],
            ["change", "change"],
          ] as const) {
            expect(member && People.isEnough(member.may, needed)).toBe(
              mayInProject(role, { file: [action] }),
            );
          }
        }
        expect(await run(people.memberOf(id, crypto.randomUUID()))).toBeNull();
        expect(await run(people.memberOf("none", owner))).toBeNull();
      },
    ),
    { numRuns: 15 },
  ));

it("tells which projects are no more", () =>
  fc.assert(
    fc.asyncProperty(
      fc.array(fc.boolean(), { maxLength: 6 }),
      async (stays) => {
        const owner = asker(crypto.randomUUID());
        const all: string[] = [];
        for (const stay of stays) {
          const { id } = await run(makeProject(fade.db, owner, { name: "a" }));
          if (!stay) await run(deleteProject(fade.db, owner, id));
          all.push(id);
        }
        const gone = await run(newPeople().gone(all));
        expect([...gone].sort()).toEqual(
          all.filter((_, index) => !stays[index]).sort(),
        );
      },
    ),
    { numRuns: 15 },
  ));

it("answers nobody but Boites", async () => {
  const error = await run(
    Effect.flip(newPeople().memberOf("any", "anyone")),
    false,
  );
  expect(error._tag).toBe("AppAway");
});
