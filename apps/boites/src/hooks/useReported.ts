import type { Common } from "@shikanime-studio/foundation/failure";
import type { Failure } from "../lib/failures";
import { useToast } from "@astryxdesign/core/Toast";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Exit } from "effect";
import { useWords } from "../i18n/messages";
import { wordsFor } from "../lib/failures";

/** Runs a change, and says so when it did not work. */
export function useReported() {
  const toast = useToast();
  const t = useWords();
  const failure = useFailure();
  return async (change: Promise<Exit.Exit<unknown, Failure | Common>>) => {
    const exit = await change;
    if (Exit.isSuccess(exit)) return true;
    toast({ body: failure(exit.cause, wordsFor(t)), type: "error" });
    return false;
  };
}
