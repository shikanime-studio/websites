import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { intoView } from "@shikanime-studio/foundation/into-view";
import { isReady } from "@shikanime-studio/foundation/sending/draft";
import { LinkFields } from "@shikanime-studio/foundation/sending/link-fields";
import { RecipientsField } from "@shikanime-studio/foundation/sending/recipients-field";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { MIN_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { useWords } from "../../i18n/messages";

const isEmailed = ({ recipients: { added, typing } }: Draft) =>
  added.length > 0 || typing.trim() !== "";

/** Who gets the link and what is said of it. All of it can stay as it is. */
export function DescribeLink({
  draft,
  why,
  onDraft,
  onMake,
}: {
  draft: Draft;
  /** Why there was none the last time, if so. */
  why: string | null;
  onDraft: (draft: Draft) => void;
  onMake: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex flex-col gap-4">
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
      {why === null ? null : (
        <div ref={intoView}>
          <Text role="alert">{why}</Text>
        </div>
      )}
      <Button
        isDisabled={!isReady(draft)}
        label={t(isEmailed(draft) ? "transfert.send" : "transfert.get")}
        {...onlineOnly}
        onClick={onMake}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
