import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { Phase } from "../../lib/phase";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { intoView } from "@shikanime-studio/foundation/into-view";
import { isReady } from "@shikanime-studio/foundation/sending/draft";
import { LinkFields } from "@shikanime-studio/foundation/sending/link-fields";
import { RecipientsField } from "@shikanime-studio/foundation/sending/recipients-field";
import { FileSize } from "@shikanime-studio/std";
import { MIN_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { useWords } from "../../i18n/messages";
import { canSend } from "../../lib/phase";
import { FromBoites } from "../boites/FromBoites";
import { FilePicker } from "./FilePicker";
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
  const { added, typing } = draft.recipients;
  const isEmailed = added.length > 0 || typing.trim() !== "";
  return (
    <div className="flex w-full flex-col gap-4">
      <Text color="secondary" size="sm">
        {t("send.chosen", {
          count: files.length,
          size: FileSize.format(
            files.reduce((sum, { size }) => sum + size, 0),
            language,
          ),
        })}
      </Text>
      <PickedFiles onRemove={onRemove} picked={files} />
      <FilePicker label={t("send.more")} onPick={onAdd} variant="secondary" />
      <FromBoites onPick={onAdd} />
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
      <Button
        isDisabled={!canSend(phase) || !isReady(draft)}
        label={t(isEmailed ? "send.email" : "send.send")}
        onClick={onSend}
        variant="primary"
        width="100%"
      />
      {problem ? (
        <div className="scroll-mb-20" ref={intoView} role="alert">
          <Text color="secondary">
            {t(`send.${problem.reason}`, {
              count: MaxFiles,
              limit: FileSize.format(maxBytes, language),
              name: problem.name ?? "",
            })}
          </Text>
        </div>
      ) : null}
    </div>
  );
}
