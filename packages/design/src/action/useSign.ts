import type { ActionState } from "./sign";
import { Duration } from "effect";
import { useEffect, useState } from "react";
import { next, Sign, SignEvent } from "./sign";

/** What a button shows of its action. How it ended goes after a moment. */
export function useSign(state: ActionState, stays: Duration.Input): Sign {
  const [kept, setKept] = useState<Sign>(() => Sign.Words());
  const sign = next(kept, SignEvent.Told({ state }));
  // At once, so that its words don't flash between the ring and the end.
  if (sign !== kept) setKept(sign);
  const millis = Duration.toMillis(stays);
  useEffect(() => {
    if (!Sign.$is("End")(sign)) return undefined;
    const timer = setTimeout(
      () => setKept((last) => next(last, SignEvent.Seen())),
      millis,
    );
    return () => clearTimeout(timer);
  }, [sign, millis]);
  return sign;
}
