import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { ChosenFile } from "../../lib/boites/picking";
import type { Phase, Problem } from "../../lib/phase";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioFilePicker } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { boitesPermission } from "@shikanime-studio/foundation/boites/permission";
import { intoView } from "@shikanime-studio/foundation/into-view";
import { isReady } from "@shikanime-studio/foundation/sending/draft";
import { LinkFields } from "@shikanime-studio/foundation/sending/link-fields";
import { RecipientsField } from "@shikanime-studio/foundation/sending/recipients-field";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { MIN_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { useWords } from "../../i18n/messages";
import { canSend } from "../../lib/phase";
import { bytesToSend, MAX_UPLOAD_SIZE } from "../../lib/transfert";
import { FromBoites } from "../boites/FromBoites";
import { PickedFiles } from "./PickedFiles";

interface ChosenFilesProps {
  phase: Extract<Phase, { _tag: "Chosen" }>;
  files: readonly ChosenFile[];
  draft: Draft;
  onDraft: (draft: Draft) => void;
  onAdd: (files: readonly ChosenFile[]) => void;
  onRemove: (index: number) => void;
  onSend: () => void;
}

function Total({ files }: Pick<ChosenFilesProps, "files">) {
  const t = useWords();
  const language = useLanguage();
  const bytes = files.reduce((sum, { size }) => sum + size, 0);
  return (
    <Text color="secondary" size="sm">
      {t("send.chosen", {
        count: files.length,
        size: FileSize.format(bytes, language),
      })}
    </Text>
  );
}

/** Who gets it, what is said of it, and until when it is there. */
function DraftFields({
  draft,
  onDraft,
}: Pick<ChosenFilesProps, "draft" | "onDraft">) {
  const t = useWords();
  return (
    <>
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
    </>
  );
}

const needsLeave = ({ reason }: { readonly reason: Problem }) =>
  reason === "notAllowed" || reason === "needsBoites";

/** Why these files can't be sent, and what helps. */
function ProblemNote({
  phase: { problem },
  onSend,
}: Pick<ChosenFilesProps, "onSend" | "phase">) {
  const t = useWords();
  const language = useLanguage();
  return problem ? (
    <div
      className="flex scroll-mb-20 flex-col items-start gap-3"
      ref={intoView}
      role="alert"
    >
      <Text color="secondary">
        {t(`send.${problem.reason}`, {
          count: MaxFiles,
          limit: FileSize.format(MAX_UPLOAD_SIZE, language),
          name: problem.name ?? "",
        })}
      </Text>
      {needsLeave(problem) ? (
        <Allow onAllowed={onSend} permission={boitesPermission} />
      ) : null}
    </div>
  ) : null;
}

const isEmailed = ({ recipients: { added, typing } }: Draft) =>
  added.length > 0 || typing.trim() !== "";

/** What is about to be sent, and what is said of it. */
export function ChosenFiles({
  phase,
  files,
  draft,
  onDraft,
  onAdd,
  onRemove,
  onSend,
}: ChosenFilesProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  // Smaller ones wait on the device until they can go.
  const isLarge = bytesToSend(files) > MAX_UPLOAD_SIZE;
  return (
    <div className="flex w-full flex-col gap-4">
      <Total files={files} />
      <PickedFiles onRemove={onRemove} picked={files} />
      <StudioFilePicker
        width="100%"
        label={t("send.more")}
        onPick={onAdd}
        variant="secondary"
      />
      <FromBoites onPick={onAdd} />
      <DraftFields draft={draft} onDraft={onDraft} />
      <Button
        isDisabled={!canSend(phase) || !isReady(draft)}
        {...(isLarge && onlineOnly)}
        label={t(isEmailed(draft) ? "send.email" : "send.send")}
        onClick={onSend}
        variant="primary"
        width="100%"
      />
      <ProblemNote onSend={onSend} phase={phase} />
    </div>
  );
}
