import type { CreditClosed } from "@shikanime-studio/accounts-sdk/credit";
import type {
  AddedEuros,
  CreditFull,
  PaymentsAway,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { useAtomSet } from "@effect/atom-react";
import { mostCreditMicros } from "@shikanime-studio/accounts-sdk/own-credit";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Exit, Match } from "effect";
import { useWords } from "../i18n/messages";
import { moneyOf } from "../lib/credit/money";
import { Client } from "../rpc/client";

/** Goes to Stripe to add credit, and says why when it can't. */
export function useAddCredit() {
  const t = useWords();
  const language = useLanguage();
  const start = useAtomSet(Client.mutation("addCredit"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const refusal = Match.typeTags<
    CreditClosed | CreditFull | PaymentsAway,
    string
  >()({
    CreditClosed: () => t("credit.closed"),
    CreditFull: () =>
      t("credit.full", { most: moneyOf(mostCreditMicros, language) }),
    PaymentsAway: () => t("credit.paymentsAway"),
  });

  const add = (euros: AddedEuros) =>
    change(async () => {
      const exit = await start({ payload: { euros } });
      if (Exit.isSuccess(exit)) window.location.assign(exit.value.url);
      return exit;
    }, refusal);
  return { add, isAdding: isChanging };
}
