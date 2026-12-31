import { useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { map } from "effect/reactivity/Atom";
import { useEffect } from "react";
import { creditAtom } from "../lib/atoms";
import { Arrival, arrivals } from "../lib/credit/arrival";

const entriesAtom = map(creditAtom, (result) => {
  const credit = getOrElse(result, () => null);
  return credit?._tag === "Open" ? credit.entries : [];
});

const arrivalOf = arrivals({
  entriesAtom,
  often: "3 seconds",
  // Stripe mostly needs seconds.
  patience: "1 minute",
});

/**
 * How far the payment is that someone comes back from. Once it is there, it
 * leaves the address, which could be opened again much later.
 */
export function usePaymentArriving(session: string): Arrival {
  const navigate = useNavigate();
  const arrival = useAtomValue(arrivalOf(session));
  const isThere = Arrival.$is("None")(arrival);
  useEffect(() => {
    if (!isThere) return;
    void navigate({
      to: "/settings/usage",
      replace: true,
      resetScroll: false,
    });
  }, [isThere, navigate]);
  return arrival;
}
