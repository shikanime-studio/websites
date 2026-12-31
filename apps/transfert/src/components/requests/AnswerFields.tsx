import type { AnswerFailure } from "../../lib/requests/answer-files";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { intoView } from "@shikanime-studio/foundation/into-view";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { MAX_MESSAGE_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { MAX_NAME_LENGTH } from "@shikanime-studio/transfert-sdk/requests";
import { useWords } from "../../i18n/messages";
import { answerFailureWords } from "../../lib/requests/answer-files";

/** What someone says with their files, which stays while they are sent. */
export interface Said {
  /** What they call themselves, or null for what their account says. */
  readonly from: string | null;
  readonly message: string;
}

interface AnswerFieldsProps {
  /** Of who asks. */
  name: string;
  /** Why it did not work the last time. */
  failure: AnswerFailure | null;
  said: Said;
  onSaid: (said: Said) => void;
  onSend: (said: { readonly from: string; readonly message: string }) => void;
}

/** Who sends the files, and what they say with them. */
export function AnswerFields({
  name,
  failure,
  said,
  onSaid,
  onSend,
}: AnswerFieldsProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const user = useStudioUser();
  const { message } = said;
  const from = said.from ?? user?.name ?? "";
  return (
    <>
      <TextInput
        description={t("answer.fromHint", { name })}
        label={t("answer.from")}
        onChange={(from) =>
          onSaid({ ...said, from: from.slice(0, MAX_NAME_LENGTH) })
        }
        value={from}
        width="100%"
      />
      <TextArea
        label={t("answer.message")}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(message) => onSaid({ ...said, message })}
        rows={3}
        value={message}
        width="100%"
      />
      <Button
        isDisabled={from.trim() === ""}
        label={t("answer.send", { name })}
        {...onlineOnly}
        onClick={() => onSend({ from: from.trim(), message: message.trim() })}
        variant="primary"
        width="100%"
      />
      <AnswerNote failure={failure} name={name} />
    </>
  );
}

function AnswerNote({
  failure,
  name,
}: {
  failure: AnswerFailure | null;
  name: string;
}) {
  const t = useWords();
  const shared = useSendingWords();
  const language = useLanguage();
  return failure ? (
    <p
      className="text-primary m-0 scroll-mb-20 text-sm"
      ref={intoView}
      role="alert"
    >
      {answerFailureWords(
        failure,
        ({ _tag }) => t(`requestFailure.${_tag}`, { name }),
        (failure) => failureWords(failure, shared, language),
      )}
    </p>
  ) : null;
}
