// @vitest-environment node
import type { TestAccounts, TestPerson } from "../../testings/accounts";
import {
  handlesPath,
  HandlesRpcs,
} from "@shikanime-studio/accounts-sdk/handles";
import { handlesScope, newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import { askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Cause, Effect, Exit } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openAccounts } from "../../testings/accounts";
import { tokenFor } from "../../testings/tokens";
import { answerHandles } from "./handles-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 120_000 });

const app = "sorties";
let accounts: TestAccounts;
let people: TestPerson[];

beforeAll(async () => {
  accounts = await openAccounts();
  people = [await accounts.newPerson(), await accounts.newPerson()];
  // Makes the app known.
  await accounts.allow(people[0]!.id, app, []);
}, 60_000);
afterAll(() => accounts.dispose());

const send: typeof fetch = (input, init) =>
  answerHandles(new Request(input, init), accounts.db);

/** Asks as Sorties does, with a token of its own. */
const ask = (token: string, handle: string, person: string) =>
  askApp(
    HandlesRpcs,
    { url: `https://accounts.test${handlesPath}`, token, within: "5 seconds" },
    (app) =>
      Effect.all({
        holder: app.holderOf({ handle }),
        handle: app.handleOf({ person }),
      }),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.runPromiseExit,
  );

const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);

describe("asking whose handle it is", () => {
  it("goes both ways, for any handle", async () => {
    const token = await tokenFor(accounts, { app, scopes: [handlesScope] });
    await fc.assert(
      fc.asyncProperty(handle, handle, async (theirs, other) => {
        const [holder, nobody] = people;
        await accounts.query(
          "update user set username = ? where id = ?",
          theirs,
          holder!.id,
        );
        expect(await ask(token, theirs, holder!.id)).toEqual(
          Exit.succeed({ holder: holder!.id, handle: theirs }),
        );
        expect(await ask(token, other, nobody!.id)).toEqual(
          Exit.succeed({
            holder: other === theirs ? holder!.id : null,
            handle: null,
          }),
        );
      }),
      { numRuns: 20 },
    );
  });

  it("is only for an app that may, and in its own name", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          scopes: fc.subarray([handlesScope, newsScope, "openid"]),
          isTheirs: fc.boolean(),
          isOver: fc.boolean(),
          isRevoked: fc.boolean(),
        }),
        async (given) => {
          const holder = people[0]!.id;
          const token = await tokenFor(accounts, {
            ...given,
            app,
            person: given.isTheirs ? holder : null,
          });
          const exit = await ask(token, "mika", holder);
          const isLetIn =
            given.scopes.includes(handlesScope) &&
            !given.isTheirs &&
            !given.isOver &&
            !given.isRevoked;
          expect(Exit.isSuccess(exit)).toBe(isLetIn);
          if (Exit.isFailure(exit)) {
            expect(Cause.squash(exit.cause)).toBeInstanceOf(NotAuthorized);
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
