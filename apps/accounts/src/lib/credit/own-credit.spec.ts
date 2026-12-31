// @vitest-environment node
import type { Database } from "@shikanime-studio/platform";
import { CreditClosed } from "@shikanime-studio/accounts-sdk/credit";
import {
  AddedEurosSchema,
  CreditFull,
  mostCreditMicros,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";
import { Cause, Duration, Effect, Exit } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterEach, expect, it, vi } from "vitest";
import { openDatabase } from "../../testings/database";
import { addPeople } from "../../testings/people";
import { addPayment } from "./ledger";
import { addCredit, ownCredit } from "./own-credit";

const open = vi.hoisted(() => ({ isOpen: false }));
vi.mock("../../platform", () => ({
  told: { STRIPE_SECRET_KEY: "sk_test_1" },
}));
vi.mock("./open", () => ({ isOpenTo: () => Effect.succeed(open.isOpen) }));
afterEach(() => void (open.isOpen = false));

const policy = { mostShown: 5, stripePatience: Duration.seconds(10) };
const url = "https://checkout.stripe.com/c/pay/cs_test_1";
const errorOf = <A, E>(exit: Exit.Exit<A, E>) =>
  Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;

it("is closed to who no flag names, and reads nothing of them", async () => {
  // Accounts is published before its live database has the table.
  const noTables = {} as Database.Db;
  expect(await Effect.runPromise(ownCredit(noTables, "ann", policy))).toEqual({
    _tag: "Closed",
  });
  expect(
    errorOf(
      await Effect.runPromiseExit(
        addCredit(noTables, "ann", { ...policy, euros: 5 }),
      ),
    ),
  ).toBeInstanceOf(CreditClosed);
});

it("starts a payment, unless they would have more than the most", async () => {
  open.isOpen = true;
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: mostCreditMicros }),
      fc.constantFrom(...AddedEurosSchema.literals),
      async (micros, euros) => {
        const db = openDatabase();
        await addPeople(db, ["ann"]);
        const paid = { session: "cs", payment: "pi", person: "ann", micros };
        await Effect.runPromise(addPayment(db, paid));
        expect(
          await Effect.runPromise(ownCredit(db, "ann", policy)),
        ).toMatchObject({
          leftMicros: micros,
          entries: [{ reason: "added", amountMicros: micros }],
        });
        const exit = await addCredit(db, "ann", { ...policy, euros }).pipe(
          Effect.provideService(FetchHttpClient.Fetch, () =>
            Promise.resolve(Response.json({ url })),
          ),
          Effect.runPromiseExit,
        );
        if (micros + euros * microsPerEuro > mostCreditMicros)
          expect(errorOf(exit)).toBeInstanceOf(CreditFull);
        else expect(exit).toEqual(Exit.succeed({ url }));
      },
    ),
    { numRuns: 30 },
  );
});
