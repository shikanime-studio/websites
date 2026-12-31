import type {
  AddedEuros,
  OwnCredit,
} from "@shikanime-studio/accounts-sdk/own-credit";
import type { Database } from "@shikanime-studio/platform";
import type { CreditPolicy } from "../policy";
import { CreditClosed } from "@shikanime-studio/accounts-sdk/credit";
import {
  CreditFull,
  mostCreditMicros,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";
import { Effect } from "effect";
import { SITE } from "../config";
import { stripeKey } from "../secrets";
import { startPayment } from "./checkout";
import { entriesOf, leftOf } from "./ledger";
import { isOpenTo } from "./open";

/** What someone has to pay with. Nothing is read while it is closed to them. */
export const ownCredit = Effect.fnUntraced(function* (
  db: Database.Db,
  person: string,
  shown: Pick<CreditPolicy, "mostShown">,
) {
  if (!(yield* isOpenTo(person))) return { _tag: "Closed" } satisfies OwnCredit;
  const [leftMicros, entries] = yield* Effect.all(
    [leftOf(db, person), entriesOf(db, person, shown)],
    { concurrency: "unbounded" },
  );
  return { _tag: "Open", leftMicros, entries } satisfies OwnCredit;
});

interface Adding extends Pick<CreditPolicy, "stripePatience"> {
  readonly euros: AddedEuros;
}

/** Starts a payment for more credit, unless they would have too much. */
export const addCredit = Effect.fnUntraced(function* (
  db: Database.Db,
  person: string,
  { euros, ...patience }: Adding,
) {
  if (!(yield* isOpenTo(person))) return yield* new CreditClosed();
  const left = yield* leftOf(db, person);
  if (left + euros * microsPerEuro > mostCreditMicros)
    return yield* new CreditFull();
  return yield* startPayment(stripeKey, {
    ...patience,
    person,
    euros,
    site: SITE,
  });
});
