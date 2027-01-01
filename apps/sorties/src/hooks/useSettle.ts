import type { Exit } from "effect";
import type { Failure } from "../lib/failures";
import type { CallError } from "./useWhy";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useWords } from "../i18n/messages";
import { failureOf } from "../lib/failures";

/** Waits for one call at a time, says why when it failed, and answers it. */
export function useSettle() {
  const t = useWords();
  const { change, isChanging } = useChange();
  return {
    isBusy: isChanging,
    settle: async <A>(
      call: Promise<Exit.Exit<A, CallError>>,
    ): Promise<Exit.Exit<A, CallError>> => {
      await change(
        () => call,
        (error: Failure) => t(failureOf(error)),
      );
      return call;
    },
  };
}
