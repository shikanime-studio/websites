import type { CreditEntry } from "@shikanime-studio/accounts-sdk/own-credit";
import { useAtomRefresh } from "@effect/atom-react";
import { paymentEntryId } from "@shikanime-studio/accounts-sdk/own-credit";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { creditAtom } from "../lib/atoms";

const often = 3000;
/** After this it is not asked for any more. Stripe mostly needs seconds. */
const patience = 60_000;

/** What is known of the payment that someone comes back from. */
export type Arrival = "arriving" | "late" | "none";

/**
 * Whether a payment is made and not there yet. Stripe tells Accounts apart from
 * the page, so the page asks again for a while. Once it is there, it leaves the
 * address, which could be opened again much later.
 */
export function usePaymentArriving(
  session: string | undefined,
  entries: readonly CreditEntry[],
): Arrival {
  const refresh = useAtomRefresh(creditAtom);
  const navigate = useNavigate();
  const [late, setLate] = useState<string>();
  const isThere =
    session !== undefined &&
    entries.some(({ id }) => id === paymentEntryId(session));
  const isLate = session !== undefined && late === session;
  const isArriving = session !== undefined && !isThere && !isLate;

  useEffect(() => {
    if (!isThere) return;
    void navigate({
      to: "/settings/usage",
      replace: true,
      resetScroll: false,
    });
  }, [isThere, navigate]);
  useEffect(() => {
    if (!isArriving) return;
    const asking = setInterval(refresh, often);
    const waiting = setTimeout(setLate, patience, session);
    return () => {
      clearInterval(asking);
      clearTimeout(waiting);
    };
  }, [isArriving, refresh, session]);

  if (isArriving) return "arriving";
  return isLate && !isThere ? "late" : "none";
}
