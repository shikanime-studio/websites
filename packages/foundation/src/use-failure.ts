import type { Cause } from "effect";
import type { Common } from "./failure";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { logDefect, toWords } from "./failure";

/** Tells what failed in the reader's language, and logs what nobody planned. */
export function useFailure() {
  const words = useStudioWords();
  const language = useLanguage();
  const isOnline = useIsOnline();
  return <E>(
    cause: Cause.Cause<E | Common>,
    own: (error: E) => string,
  ): string => {
    Effect.runFork(logDefect(cause));
    return toWords(cause, own, { words, language, isOnline });
  };
}
