import type { BoitesAccessOptions } from "./server";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { AccountsAway, NotAllowed } from "../access/contract";
import { accounts } from "../auth/tables";
import { BoitesAccessRpcs, boitesPath } from "./contract";
import { answerBoitesAccess } from "./server";

const user = { id: "me", name: "Me", email: "me@example.com", image: null };

const ask = (
  row: readonly string[] | null,
  getAccessToken: ReturnType<
    BoitesAccessOptions["auth"]
  >["api"]["getAccessToken"],
  isIn = true,
) =>
  askApp(
    BoitesAccessRpcs,
    { url: `https://app.test${boitesPath}`, within: "5 seconds" },
    (app) => app.access(),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerBoitesAccess(new Request(input, init), {
        identity: Layer.succeed(SignedIn, (call) =>
          isIn
            ? Effect.provideService(call, CurrentUser, user)
            : Effect.fail(new NotSignedIn()),
        ),
        auth: () => ({ api: { getAccessToken } }),
        db: () => drizzle(() => Promise.resolve({ rows: row ? [row] : [] })),
        accounts,
      }),
    ),
    Effect.result,
    Effect.runPromise,
  );

it("gives the token of the permission, whose it is and how long it lasts", () =>
  fc.assert(
    fc.asyncProperty(
      fc.record({ row: fc.uuid(), person: fc.uuid(), token: fc.uuid() }),
      fc.option(fc.integer({ min: 1, max: 600 }), { nil: undefined }),
      async ({ row, person, token }, seconds) => {
        const answer = await ask([row, person], ({ body }) => {
          expect(body).toEqual({ accountId: row, userId: user.id });
          return Promise.resolve({
            accessToken: token,
            accessTokenExpiresAt:
              seconds === undefined
                ? undefined
                : new Date(Date.now() + seconds * 1000),
          });
        });
        const given = Result.getOrThrow(answer);
        expect(given).toMatchObject({ token, person });
        const lasts = (seconds ?? 0) * 1000;
        expect(given.lasts).toBeLessThanOrEqual(lasts);
        expect(given.lasts).toBeGreaterThan(lasts - 5000);
      },
    ),
    { numRuns: 20 },
  ));

it("says why there is none", async () => {
  const refuse = (error: Error) => () => Promise.reject(error);
  const gone = Object.assign(new Error("no"), { statusCode: 400 });
  const any = refuse(new Error("unused"));
  expect(await ask(null, any)).toEqual(Result.fail(new NotAllowed()));
  expect(await ask(["a", "b"], refuse(gone))).toEqual(
    Result.fail(new NotAllowed()),
  );
  expect(await ask(["a", "b"], any)).toEqual(Result.fail(new AccountsAway()));
  expect(await ask(["a", "b"], any, false)).toEqual(
    Result.fail(new NotSignedIn()),
  );
});
