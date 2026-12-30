import type { Draft } from "../../lib/links/link-draft";
import type { Phase } from "../../lib/phase";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { MaxFiles } from "@shikanime-studio/app/access/transfer";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview";
import { useWords } from "../../i18n/messages";
import { isReady } from "../../lib/links/link-draft";
import { canSend } from "../../lib/phase";
import { MIN_PASSWORD_LENGTH } from "../../lib/transfert";
import { RecipientsField } from "../emailing/RecipientsField";
import { FilePicker } from "./FilePicker";
import { LinkFields } from "./LinkFields";
import { PickedFiles } from "./PickedFiles";

interface ChosenFilesProps {
  phase: Extract<Phase, { _tag: "Chosen" }>;
  files: readonly File[];
  maxBytes: number;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  onAdd: (files: readonly File[]) => void;
  onRemove: (index: number) => void;
  onSend: () => void;
}

/** What is about to be sent, and what is said of it. */
export function ChosenFiles({
  phase,
  files,
  maxBytes,
  draft,
  onDraft,
  onAdd,
  onRemove,
  onSend,
}: ChosenFilesProps) {
  const t = useWords();
  const language = useLanguage();
  const { problem } = phase;
  return (
    <div className="flex w-full flex-col gap-4">
      <Text color="secondary" size="sm">
        {t("send.chosen", {
          count: files.length,
          size: formatBytes(
            files.reduce((sum, { size }) => sum + size, 0),
            language,
          ),
        })}
      </Text>
      <PickedFiles onRemove={onRemove} picked={files} />
      <FilePicker label={t("send.more")} onPick={onAdd} variant="secondary" />
      <RecipientsField
        onChange={(recipients) => onDraft({ ...draft, recipients })}
        value={draft.recipients}
      />
      <LinkFields
        draft={draft}
        end={{ label: t("details.end") }}
        onChange={onDraft}
        password={{
          label: t("details.password"),
          hint: t("details.passwordHint", { count: MIN_PASSWORD_LENGTH }),
        }}
      />
      {problem ? (
        <div role="alert">
          <Text color="secondary">
            {t(`send.${problem.reason}`, {
              count: MaxFiles,
              limit: formatBytes(maxBytes, language),
              name: problem.name ?? "",
            })}
          </Text>
        </div>
      ) : null}
      <Button
        isDisabled={!canSend(phase) || !isReady(draft)}
        label={t(draft.recipients.trim() ? "send.email" : "send.send")}
        onClick={onSend}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
