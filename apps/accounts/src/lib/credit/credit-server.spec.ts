// @vitest-environment node
import type { TestAccounts, TestPerson } from "../../testings/accounts";
import * as Credit from "@shikanime-studio/accounts-sdk/credit";
import { costOf } from "@shikanime-studio/accounts-sdk/prices";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Cause, Effect, Exit, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it } from "vitest";
import { openAccounts } from "../../testings/accounts";
import { tokenFor } from "../../testings/tokens";
import { answerCredit } from "./credit-server";
import { addPayment } from "./ledger";

const app = "fade";
const site = "https://accounts.test";
let accounts: TestAccounts;
let someone: TestPerson;
let stranger: TestPerson;

beforeAll(async () => {
  accounts = await openAccounts();
  [someone, stranger] = [
    await accounts.newPerson(),
    await accounts.newPerson(),
  ];
  // Makes the app known.
  await accounts.allow(someone.id, app, []);
}, 60_000);
afterAll(() => accounts.dispose());

/** Accounts, which gives this token and is open to `someone`. */
const answering =
  (token: string): typeof fetch =>
  (input, init) => {
    const request = new Request(input, init);
    return request.url.endsWith("/oauth2/token")
      ? Promise.resolve(Response.json({ access_token: token, expires_in: 600 }))
      : answerCredit(request, {
          db: accounts.db,
          isOpenTo: (person) => Effect.succeed(person === someone.id),
        });
  };

/** Does this as the server of Fade does, with what the SDK gives it. */
const asFade = <A, E>(
  token: string,
  work: (credit: Credit.Credit["Service"]) => Effect.Effect<A, E>,
) =>
  Effect.flatMap(Credit.Credit, work).pipe(
    Effect.provide(
      Credit.layer({
        accountsSite: site,
        clientId: app,
        clientSecret: Effect.succeed(Redacted.make("secret")),
      }),
    ),
    Effect.provideService(FetchHttpClient.Fetch, answering(token)),
    Effect.runPromiseExit,
  );

const errorOf = <A, E>(exit: Exit.Exit<A, E>) =>
  Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;

const own = () => tokenFor(accounts, { app, scopes: [ownScopes.credit] });

it("lets an app take what its use costs, and give it back", async () => {
  const token = await own();
  const micros = 10_000_000;
  await Effect.runPromise(
    addPayment(accounts.db, {
      ...{ session: "cs", payment: "pi", person: someone.id, micros },
    }),
  );
  await fc.assert(
    fc.asyncProperty(
      fc.uuid(),
      fc.integer({ min: 1, max: 1000 }),
      async (key, units) => {
        const person = someone.id;
        const use = { person, key, meter: "compute", units } as const;
        const left = await asFade(token, (credit) =>
          Effect.gen(function* () {
            const taken = yield* credit.take(use);
            yield* credit.giveBack({ person, key });
            return [taken.leftMicros, (yield* credit.of(person)).leftMicros];
          }),
        );
        expect(left).toEqual(
          Exit.succeed([micros - costOf("compute", units), micros]),
        );
        expect(
          errorOf(await asFade(token, (credit) => credit.take(use))),
        ).toBeInstanceOf(Credit.CreditReturned);
      },
    ),
    { numRuns: 10 },
  );
});

it("says why nothing was taken", async () => {
  const token = await own();
  const use = { key: "k", meter: "storage", units: 1e14 } as const;
  const dear = await asFade(token, (credit) =>
    credit.take({ ...use, person: someone.id }),
  );
  expect(errorOf(dear)).toMatchObject({
    _tag: "NotEnoughCredit",
    costMicros: costOf("storage", 1e14),
  });
  const closed = await asFade(token, (credit) =>
    credit.take({ ...use, person: stranger.id }),
  );
  expect(errorOf(closed)).toBeInstanceOf(Credit.CreditClosed);
});

it("is only for an app that may, and in its own name", async () => {
  for (const given of [
    { app, scopes: [ownScopes.roles] },
    { app, scopes: [ownScopes.credit], person: someone.id },
    { app, scopes: [ownScopes.credit], isOver: true },
  ]) {
    const token = await tokenFor(accounts, given);
    const exit = await asFade(token, (credit) => credit.of(someone.id));
    expect(errorOf(exit)).toBeInstanceOf(AppAway);
  }
});
