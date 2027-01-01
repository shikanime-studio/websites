import type { Common } from "@shikanime-studio/foundation/failure";
import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { Cause } from "effect";
import type { SortieFailure } from "../../lib/sorties/failures";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useWords } from "../../i18n/messages";
import { sortieFailureWords } from "../../lib/sorties/failures";

/** The words for what is between photos and a sortie. */
export function useSortieWords() {
  const t = useWords();
  const say = useSendingWords();
  const language = useLanguage();
  const others = (error: SendFailure) => failureWords(error, say, language);
  return sortieFailureWords(t, others);
}

/** Tells why photos did not get to a sortie, and logs our own mistakes. */
export function useSortieFailure() {
  const own = useSortieWords();
  const failure = useFailure();
  return (cause: Cause.Cause<SortieFailure | Common>): string =>
    failure(cause, own);
}
