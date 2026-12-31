// @vitest-environment node
import type { TestAccounts, TestPerson } from "../../testings/accounts";
import { RoleSchema } from "@shikanime-studio/accounts-sdk/role";
import { rolesPath, RolesRpcs } from "@shikanime-studio/accounts-sdk/roles";
import { handlesScope } from "@shikanime-studio/accounts-sdk/scopes";
import { askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Cause, Effect, Exit } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openAccounts } from "../../testings/accounts";
import { tokenFor } from "../../testings/tokens";
import { answerRoles } from "./roles-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 120_000 });

const app = "fade";
let accounts: TestAccounts;
let someone: TestPerson;

beforeAll(async () => {
  accounts = await openAccounts();
  someone = await accounts.newPerson();
  // Makes the app known.
  await accounts.allow(someone.id, app, []);
}, 60_000);
afterAll(() => accounts.dispose());

const send: typeof fetch = (input, init) =>
  answerRoles(new Request(input, init), accounts.db);

const at = {
  url: `https://accounts.test${rolesPath}`,
  within: "5 seconds",
} as const;

/** Asks as Support does, with a token of its own. */
const askHelpers = (token: string) =>
  askApp(RolesRpcs, { ...at, token }, (app) =>
    Effect.all([
      app.may({ person: someone.id, right: "ticket:treat" }),
      app.whoMay({ right: "ticket:treat" }),
    ]),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.runPromiseExit,
  );

/** Asks as Fade does, with a token of its own. */
const ask = (token: string, person: string) =>
  askApp(RolesRpcs, { ...at, token }, (app) => app.roleOf({ person })).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.runPromiseExit,
  );

const roles: readonly unknown[] = RoleSchema.literals;

/** What the database can hold, also from another version of Accounts. */
const kept = fc.oneof(
  fc.constantFrom(...RoleSchema.literals),
  fc.constantFrom(null, "", "ADMIN", "admin,user", "owner"),
);

describe("asking what someone is in the studio", () => {
  it("says a role only where there is one that counts", async () => {
    const token = await tokenFor(accounts, {
      app,
      scopes: [ownScopes.roles],
    });
    await fc.assert(
      fc.asyncProperty(kept, fc.boolean(), async (role, isBanned) => {
        await accounts.query(
          "update user set role = ?, banned = ? where id = ?",
          role,
          Number(isBanned),
          someone.id,
        );
        const isRole = roles.includes(role);
        const helps = (role === "admin" || role === "support") && !isBanned;
        expect(await askHelpers(token)).toEqual(
          Exit.succeed([
            helps,
            // Their name is their address, in these tests.
            helps ? [{ id: someone.id, name: someone.email }] : [],
          ]),
        );
        expect(await ask(token, someone.id)).toEqual(
          Exit.succeed(isRole && !isBanned ? role : "user"),
        );
      }),
      { numRuns: 30 },
    );
    expect(await ask(token, crypto.randomUUID())).toEqual(Exit.succeed("user"));
  });

  it("is only for an app that may, and in its own name", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.subarray([ownScopes.roles, handlesScope, "openid"]),
        fc.boolean(),
        async (scopes, isTheirs) => {
          const person = isTheirs ? someone.id : null;
          const token = await tokenFor(accounts, { app, scopes, person });
          const exit = await ask(token, someone.id);
          const isLetIn = scopes.includes(ownScopes.roles) && !isTheirs;
          expect(Exit.isSuccess(exit)).toBe(isLetIn);
          if (Exit.isFailure(exit)) {
            expect(Cause.squash(exit.cause)).toBeInstanceOf(NotAuthorized);
          }
        },
      ),
      { numRuns: 30 },
    );
  });
});
