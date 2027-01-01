// @vitest-environment node
import {
  handleLength,
  reservedHandles,
} from "@shikanime-studio/accounts-sdk/handle";
import {
  HandleTaken,
  ownHandlePath,
  OwnHandleRpcs,
  SomeoneElse,
} from "@shikanime-studio/accounts-sdk/own-handle";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { users } from "../../schema";
import { openDatabase } from "../../testings/database";
import { handleOf } from "./handles";
import { answerOwnHandle } from "./own-handle-server";

const names = ["ann", "ben"] as const;
type Name = (typeof names)[number];
const emailOf = (name: Name) => `${name}@example.com`;

/** Accounts with two people, where `who` is signed in, or nobody. */
async function accountsWithTwo() {
  const db = openDatabase();
  const times = { createdAt: new Date(0), updatedAt: new Date(0) };
  await db.insert(users).values(
    names.map((name) => ({
      ...{ id: name, name, email: emailOf(name), emailVerified: true },
      ...times,
    })),
  );
  const identityOf = (who: Name | null) =>
    Layer.succeed(SignedIn, (call) =>
      who === null
        ? Effect.fail(new NotSignedIn())
        : Effect.provideService(call, CurrentUser, {
            ...{ id: who, name: who, email: emailOf(who), image: null },
          }),
    );
  const choose = (who: Name | null, handle: string, email: string) =>
    askApp(
      OwnHandleRpcs,
      { url: `https://accounts.test${ownHandlePath}`, within: "5 seconds" },
      (accounts) => accounts.chooseHandle({ handle, email }),
    ).pipe(
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerOwnHandle(new Request(input, init), {
          db: () => db,
          identity: identityOf(who),
        }),
      ),
      Effect.result,
      Effect.runPromise,
    );
  const held = (who: Name) => Effect.runPromise(handleOf(db, who));
  return { choose, held };
}

/** Few, so that both want the same one often. */
const wanted = fc.constantFrom("mika", "mika-2", "0-0");

describe("choosing a handle from another app", () => {
  it("gives one to each, and never the same to two", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.constantFrom(...names), wanted), { maxLength: 6 }),
        async (choices) => {
          const { choose, held } = await accountsWithTwo();
          const model = new Map<Name, string>();
          for (const [who, handle] of choices) {
            const isFree = names.every(
              (name) => name === who || model.get(name) !== handle,
            );
            if (isFree) model.set(who, handle);
            expect(await choose(who, handle, emailOf(who))).toEqual(
              isFree
                ? Result.succeed(undefined)
                : Result.fail(new HandleTaken()),
            );
            for (const name of names) {
              expect(await held(name)).toBe(model.get(name) ?? null);
            }
          }
        },
      ),
      { numRuns: 25 },
    ));

  it("changes nothing for someone else, or for nobody", () =>
    fc.assert(
      fc.asyncProperty(
        fc.constantFrom("ben", null),
        wanted,
        async (who, handle) => {
          const { choose, held } = await accountsWithTwo();
          expect(await choose(who, handle, emailOf("ann"))).toEqual(
            Result.fail(
              who === null
                ? new NotSignedIn()
                : new SomeoneElse({ email: emailOf(who) }),
            ),
          );
          expect([await held("ann"), await held("ben")]).toEqual([null, null]);
        },
      ),
      { numRuns: 10 },
    ));

  it("takes none that can't be, whatever a page sends", () =>
    fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constantFrom(...reservedHandles, "", "a", "a.b", "a b"),
          fc.string({ minLength: handleLength.most + 1, maxLength: 60 }),
        ),
        async (handle) => {
          const { choose, held } = await accountsWithTwo();
          const chosen = await choose("ann", handle, emailOf("ann"));
          expect(Result.isFailure(chosen)).toBe(true);
          expect(await held("ann")).toBeNull();
        },
      ),
      { numRuns: 25 },
    ));
});
