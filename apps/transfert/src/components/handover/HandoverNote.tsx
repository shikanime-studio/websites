import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { handingApps } from "@shikanime-studio/transfert-sdk/handover";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { handoverAtom } from "../../lib/handover/handover-atoms";

/**
 * Says that files of another app wait for who is signed out, or why they are
 * not here.
 */
export function HandoverNote({
  id,
  isSignedIn,
}: {
  id: string;
  isSignedIn: boolean;
}) {
  const t = useWords();
  const say = useSendingWords();
  const language = useLanguage();
  const read = useAtomValue(handoverAtom(id));
  if (isFailure(read)) {
    return (
      <FailureText
        cause={read.cause}
        own={(error) => failureWords(error, say, language)}
      />
    );
  }
  if (!isSuccess(read)) return null;
  const handed = read.value;
  if (handed === null) return <Text role="alert">{t("handover.gone")}</Text>;
  const count = handed.files.length;
  return isSignedIn || count === 0 ? null : (
    <Text>{t("handover.waits", { count, app: handingApps[handed.app] })}</Text>
  );
}
