import type { Common } from "@shikanime-studio/foundation/failure";
import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { Cause } from "effect";
import type { LinkFailure } from "../../lib/transfert/failures";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useWords } from "../../i18n/messages";
import { linkFailureWords } from "../../lib/transfert/failures";

/** The words for what is between photos and a link. */
export function useLinkWords() {
  const t = useWords();
  const say = useSendingWords();
  const language = useLanguage();
  const others = (error: SendFailure) => failureWords(error, say, language);
  return linkFailureWords(t, others);
}

/** Tells why there is no link, and logs our own mistakes. */
export function useLinkFailure() {
  const own = useLinkWords();
  const failure = useFailure();
  return (cause: Cause.Cause<LinkFailure | Common>): string =>
    failure(cause, own);
}
