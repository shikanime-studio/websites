import type { CreditEntry } from "@shikanime-studio/accounts-sdk/own-credit";
import { useAtomRefresh } from "@effect/atom-react";
import { paymentEntryId } from "@shikanime-studio/accounts-sdk/own-credit";
import { useEffect } from "react";
import { creditAtom } from "../lib/atoms";

const often = 3000;

/**
 * Whether a payment is made and not there yet. Stripe tells Accounts apart from
 * the page, mostly within seconds, so the page asks again until it is there.
 */
export function usePaymentArriving(
  session: string | undefined,
  entries: readonly CreditEntry[],
): boolean {
  const refresh = useAtomRefresh(creditAtom);
  const isArriving =
    session !== undefined &&
    entries.every(({ id }) => id !== paymentEntryId(session));
  useEffect(() => {
    if (!isArriving) return;
    const timer = setInterval(refresh, often);
    return () => clearInterval(timer);
  }, [isArriving, refresh]);
  return isArriving;
}
