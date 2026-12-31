// @vitest-environment node
import { Newsroom } from "@shikanime-studio/accounts-sdk/newsroom";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { AdminsUnknown } from "@shikanime-studio/support-sdk/contract";
import { FeedbackApp } from "@shikanime-studio/support-sdk/feedback";
import { Cause, Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { accounts, users } from "../../schema";
import { openDatabase } from "../database-fixture";
import { onlyAdmin } from "./admin";
import { tellAdmins } from "./told";

const people = ["ann", "ben", "cho"] as const;
/** Each has another id here than in Accounts. */
const inAccounts = (person: string) => `accounts-${person}`;

/** Support, where some came through Accounts and the others in another way. */
async function supportWith(linked: readonly string[]) {
  const db = openDatabase();
  const at = new Date(0);
  const times = { createdAt: at, updatedAt: at };
  await db.insert(users).values(
    people.map((id) => ({
      ...{ id, name: id, email: `${id}@example.com`, emailVerified: true },
      ...times,
    })),
  );
  await db.insert(accounts).values(
    people.map((id) => ({
      ...{ id, userId: id, accountId: inAccounts(id) },
      providerId: linked.includes(id) ? "accounts" : "credential",
      ...times,
    })),
  );
  return db;
}

const adminsAre = (admins: readonly string[] | null) => {
  const known =
    admins === null
      ? Effect.fail(new AppAway({ cause: "for the test" }))
      : Effect.succeed(admins.map(inAccounts));
  return Layer.succeed(Roles, {
    admins: known,
    roleOf: (person) =>
      Effect.map(known, (ids) => (ids.includes(person) ? "admin" : "user")),
  });
};

const some = fc.subarray([...people]);

describe("reading what people wrote", () => {
  it("is for the admins of Accounts, and nobody while it is away", async () => {
    await fc.assert(
      fc.asyncProperty(
        some,
        fc.option(some, { nil: null }),
        fc.constantFrom(...people),
        async (linked, admins, person) => {
          const db = await supportWith(linked);
          const exit = await Effect.runPromiseExit(
            onlyAdmin(db, accounts, person).pipe(
              Effect.provide(adminsAre(admins)),
            ),
          );
          const isLinked = linked.includes(person);
          expect(Exit.isSuccess(exit)).toBe(
            isLinked && admins !== null && admins.includes(person),
          );
          if (Exit.isFailure(exit)) {
            expect(Cause.squash(exit.cause)).toBeInstanceOf(
              isLinked && admins === null ? AdminsUnknown : NotAuthorized,
            );
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe("telling who looks after the studio", () => {
  it("tells every admin of the last one, and never fails", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(some, { nil: null }),
        fc.constantFrom(...FeedbackApp.literals),
        fc.string({ minLength: 1, maxLength: 100 }),
        async (admins, app, message) => {
          const told: unknown[] = [];
          const newsroom = Layer.succeed(Newsroom, {
            tell: (to, { key, path, replaces, words }) =>
              Effect.sync(() => {
                told.push({ to, key, path, replaces, body: words.en.body });
              }),
          });
          await Effect.runPromise(
            tellAdmins({ app, message, replyEmail: null }).pipe(
              Effect.provide(Layer.merge(adminsAre(admins), newsroom)),
            ),
          );
          expect(told).toEqual(
            admins === null
              ? []
              : [
                  {
                    to: admins.map(inAccounts),
                    key: "feedback",
                    path: "/inbox",
                    replaces: true,
                    body: message.replace(/\s+/g, " "),
                  },
                ],
          );
        },
      ),
      { numRuns: 60 },
    );
  });
});
