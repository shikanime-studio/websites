import type { Draft } from "../../sending/draft";
import type { SendFailure } from "../../sending/failures";
import { Button } from "@astryxdesign/core/Button";
import { MIN_PASSWORD_LENGTH } from "@shikanime-studio/sdk/details";
import { isReady } from "../../sending/draft";
import { useSendingWords } from "../../sending/words";
import { useOnlineOnly } from "../../use-online-only";
import { FailureNote } from "./FailureNote";
import { LinkFields } from "./LinkFields";
import { RecipientsField } from "./RecipientsField";

/** Asks what the link is and who gets it. All of it can be left as it is. */
export function SendForm({
  count,
  draft,
  failure,
  onDraft,
  onSend,
}: {
  count: number;
  draft: Draft;
  /** Why it did not work the last time. */
  failure: SendFailure | null;
  onDraft: (draft: Draft) => void;
  onSend: () => void;
}) {
  const t = useSendingWords();
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary m-0 text-sm">
        {t("sending.files", { count })}
      </p>
      <RecipientsField
        onChange={(recipients) => onDraft({ ...draft, recipients })}
        value={draft.recipients}
      />
      <LinkFields
        draft={draft}
        end={{
          label: t("details.end"),
          inDays: (days) => t("details.days", { days }),
        }}
        onChange={onDraft}
        password={{
          label: t("details.password"),
          hint: t("details.passwordHint", { count: MIN_PASSWORD_LENGTH }),
        }}
      />
      <FailureNote failure={failure} />
      <Button
        isDisabled={!isReady(draft)}
        label={t(draft.recipients.trim() ? "sending.send" : "sending.get")}
        {...onlineOnly}
        onClick={onSend}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
