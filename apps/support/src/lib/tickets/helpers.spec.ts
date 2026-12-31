// @vitest-environment node
import { Newsroom } from "@shikanime-studio/accounts-sdk/newsroom";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { RolesUnknown } from "@shikanime-studio/support-sdk/contract";
import { FeedbackApp } from "@shikanime-studio/support-sdk/feedback";
import { Cause, Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { accounts, users } from "../../schema";
import { openDatabase } from "../../testings/database";
import { onlyHelper } from "./helpers";
import { tellHelpers, tellOfAssigned, tellOfTicket, tellWriter } from "./told";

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

/** Accounts, which knows who helps, or is away. */
const helpersAre = (helpers: readonly string[] | null) => {
  const known =
    helpers === null
      ? Effect.fail(new AppAway({ cause: "for the test" }))
      : Effect.succeed(helpers.map((id) => ({ id: inAccounts(id), name: id })));
  return Layer.succeed(Roles, {
    roleOf: () => Effect.die("Support only asks for the right"),
    may: (person) =>
      Effect.map(known, (all) => all.some(({ id }) => id === person)),
    whoMay: () => known,
  });
};

const some = fc.subarray([...people]);
const maybeSome = fc.option(some);

describe("treating the tickets of others", () => {
  it("is for whom Accounts allows it, and nobody while it is away", async () => {
    await fc.assert(
      fc.asyncProperty(
        some,
        maybeSome,
        fc.constantFrom(...people),
        async (linked, helpers, person) => {
          const db = await supportWith(linked);
          const exit = await Effect.runPromiseExit(
            onlyHelper(db, accounts, person).pipe(
              Effect.provide(helpersAre(helpers)),
            ),
          );
          const isLinked = linked.includes(person);
          if (isLinked && helpers?.includes(person)) {
            expect(exit).toEqual(Exit.succeed(inAccounts(person)));
            return;
          }
          expect(Exit.isFailure(exit)).toBe(true);
          if (Exit.isFailure(exit)) {
            expect(Cause.squash(exit.cause)).toBeInstanceOf(
              isLinked && helpers === null ? RolesUnknown : NotAuthorized,
            );
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe("the bell", () => {
  const about = fc.record({
    id: fc.uuid(),
    app: fc.constantFrom(...FeedbackApp.literals),
    message: fc.string({ minLength: 1, maxLength: 100 }),
  });

  /** What was told to whom, and where it leads. */
  const toldBy = async (
    helpers: readonly string[] | null,
    telling: Effect.Effect<void, never, Newsroom | Roles>,
  ) => {
    const told: unknown[] = [];
    const newsroom = Layer.succeed(Newsroom, {
      tell: (to, { path, words }) =>
        Effect.sync(() => {
          told.push({ to, path, body: words.en.body });
        }),
    });
    await Effect.runPromise(
      telling.pipe(Effect.provide(Layer.merge(helpersAre(helpers), newsroom))),
    );
    return told;
  };

  it("tells whoever has to do something, and never fails", async () => {
    await fc.assert(
      fc.asyncProperty(maybeSome, about, async (helpers, about) => {
        const body = about.message.replace(/\s+/g, " ");
        const all = helpers?.map(inAccounts);
        const toAll = (path: string) => (all ? [{ to: all, path, body }] : []);
        const inbox = `/inbox/${about.id}`;
        expect(await toldBy(helpers, tellOfTicket(about))).toEqual(
          toAll("/inbox"),
        );
        expect(await toldBy(helpers, tellHelpers(about, null))).toEqual(
          toAll(inbox),
        );
        const hal = { id: "hal", name: "Hal" };
        const toHal = [{ to: ["hal"], path: inbox, body }];
        expect(await toldBy(helpers, tellHelpers(about, hal))).toEqual(toHal);
        expect(await toldBy(helpers, tellOfAssigned(about, "hal"))).toEqual(
          toHal,
        );
        expect(await toldBy(helpers, tellWriter(about, "ann"))).toEqual([
          { to: ["ann"], path: `/tickets/${about.id}`, body },
        ]);
      }),
      { numRuns: 60 },
    );
  });
});
