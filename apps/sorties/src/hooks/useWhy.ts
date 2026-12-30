import type { Common } from "@shikanime-studio/foundation/failure";
import type { Cause } from "effect";
import type { Failure } from "../lib/failures";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useWords } from "../i18n/messages";
import { failureOf } from "../lib/failures";

/** What a call of Sorties can fail with. */
export type CallError = Failure | Common;

/** Tells why something failed and what helps, and logs our own mistakes. */
export function useWhy() {
  const t = useWords();
  const failure = useFailure();
  return (cause: Cause.Cause<CallError>): string =>
    failure(cause, (error: Failure) => t(failureOf(error)));
}
