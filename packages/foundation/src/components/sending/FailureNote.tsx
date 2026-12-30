import type { SendFailure } from "../../sending/failures";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { intoView } from "../../into-view";
import { failureWords } from "../../sending/failures";
import { useSendingWords } from "../../sending/words";

/** What went wrong, and what helps. */
export function FailureNote({ failure }: { failure: SendFailure | null }) {
  const t = useSendingWords();
  const language = useLanguage();
  return failure ? (
    <p
      className="text-primary m-0 scroll-mb-20 text-sm"
      ref={intoView}
      role="alert"
    >
      {failureWords(failure, t, language)}
    </p>
  ) : null;
}
