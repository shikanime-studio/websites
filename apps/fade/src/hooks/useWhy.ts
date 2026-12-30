import type { Cause } from "effect";
import type { Failure } from "../lib/failures";
import { logDefect } from "@shikanime-studio/foundation/failure";
import { Effect } from "effect";
import { useWords } from "../i18n/messages";
import { failureOf } from "../lib/failures";

/** A page says the same thing each time it is drawn, and logs it once. */
const logged = new WeakSet<object>();

const logOnce = (cause: Cause.Cause<Failure>) => {
  if (logged.has(cause)) return;
  logged.add(cause);
  Effect.runFork(logDefect(cause));
};

/** Says why, after what failed when that is given. */
export type Why = (cause: Cause.Cause<Failure>, what?: string) => string;

/** Tells why something failed, after `what` failed, and logs our mistakes. */
export function useWhy(): Why {
  const t = useWords();
  return (cause, what) => {
    logOnce(cause);
    const why = t(failureOf(cause));
    return what === undefined ? why : `${what} ${why}`;
  };
}
