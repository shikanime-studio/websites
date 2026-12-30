// @vitest-environment node
import type { TestAccounts, TestPerson } from "../projects/projects-fixture";
import { createHash } from "node:crypto";
import { askApp } from "@shikanime-studio/app/access/ask";
import { handlesPath, HandlesRpcs } from "@shikanime-studio/app/access/handles";
import { handlesScope } from "@shikanime-studio/app/access/handles-scope";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import { newsScope } from "@shikanime-studio/app/news/scope";
import { Cause, Effect, Exit } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openAccounts } from "../projects/projects-fixture";
import { answerHandles } from "./handles-server";

let accounts: TestAccounts;
let people: TestPerson[];

beforeAll(async () => {
  accounts = await openAccounts();
  people = [await accounts.newPerson(), await accounts.newPerson()];
  // Makes the app known.
  await accounts.allow(people[0]!.id, "sorties", []);
}, 60_000);
afterAll(() => accounts.dispose());

const send: typeof fetch = (input, init) =>
  answerHandles(new Request(input, init), accounts.store.db);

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

interface Given {
  readonly scopes: readonly string[];
  readonly isTheirs: boolean;
  readonly isOver: boolean;
  readonly isRevoked: boolean;
}

/** A token as Accounts keeps it, given to the app or to a person of it. */
async function tokenFor({ scopes, isTheirs, isOver, isRevoked }: Given) {
  const token = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  await accounts.query(
    `insert into oauth_access_token
      (id, token, client_id, user_id, scopes, expires_at, created_at, revoked)
     values (?, ?, 'sorties', ?, ?, ?, ?, ?)`,
    token,
    createHash("sha256").update(token).digest("base64url"),
    isTheirs ? people[0]!.id : null,
    JSON.stringify(scopes),
    now + (isOver ? -60 : 600),
    now,
    isRevoked ? now : null,
  );
  return token;
}

const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);

describe("asking whose handle it is", () => {
  it("goes both ways, for any handle", async () => {
    const token = await tokenFor({
      scopes: [handlesScope],
      isTheirs: false,
      isOver: false,
      isRevoked: false,
    });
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
          const exit = await ask(await tokenFor(given), "mika", people[0]!.id);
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
