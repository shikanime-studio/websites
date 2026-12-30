import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import { useToast } from "@astryxdesign/core/Toast";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit } from "effect";

/**
 * Does what was pressed, and says what went wrong and what helps. Answers
 * whether it was done.
 */
export function useAttempt() {
  const t = useSendingWords();
  const language = useLanguage();
  const failure = useFailure();
  const toast = useToast();
  return async (
    step: Effect.Effect<unknown, SendFailure>,
  ): Promise<boolean> => {
    const exit = await Effect.runPromiseExit(step);
    if (Exit.isSuccess(exit)) return true;
    const own = (error: SendFailure) => failureWords(error, t, language);
    toast({ body: failure(exit.cause, own), type: "error" });
    return false;
  };
}
