import type { ChosenFile } from "../../lib/boites/picking";
import type { Handed } from "../../lib/handover/handovers";
import type { Phase } from "../../lib/phase";
import { Text } from "@astryxdesign/core/Text";
import { StudioFilePicker } from "@shikanime-studio/design";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { useDroppedFiles } from "../../hooks/useDroppedFiles";
import { useTransfertForm } from "../../hooks/useTransfertForm";
import { useWords } from "../../i18n/messages";
import { FromBoites } from "../boites/FromBoites";
import { LinkEmails } from "../emailing/LinkEmails";
import { BackToApp } from "../handover/BackToApp";
import { ChosenFiles } from "./ChosenFiles";
import { PickedFiles } from "./PickedFiles";
import { SendingProgress } from "./SendingProgress";

const column = "flex w-full flex-col gap-3";

/** Where files are chosen or dropped, before there are any. */
function FirstFiles({
  isOver,
  onPick,
}: {
  /** Whether files are held over the page. */
  isOver: boolean;
  onPick: (files: readonly ChosenFile[]) => void;
}) {
  const t = useWords();
  return (
    <div
      className={`border-border border border-dashed p-4 ${column} ${isOver ? "bg-surface" : ""}`}
    >
      <StudioFilePicker
        width="100%"
        label={t("send.choose")}
        onPick={onPick}
        variant="primary"
      />
      <FromBoites onPick={onPick} />
      <span className="hidden text-center pointer-fine:block">
        <Text color="secondary" size="sm">
          {t("send.drop")}
        </Text>
      </span>
    </div>
  );
}

/** The link to what was sent, to give to others. */
function SentFiles({
  phase: { id, access },
  form: { again, handed, picked },
}: {
  phase: Extract<Phase, { _tag: "Done" }>;
  form: ReturnType<typeof useTransfertForm>;
}) {
  const t = useWords();
  return (
    <div className={column}>
      <LinkReady
        hasPassword={access === "password"}
        again={t("send.again")}
        onAgain={again}
        url={`${window.location.origin}/t/${id}`}
      />
      {handed ? <BackToApp handed={handed} isSent /> : null}
      <LinkEmails id={id} />
      <PickedFiles picked={picked} />
    </div>
  );
}

/** Picks files, says what they are, sends them, then gives the link to them. */
export function TransfertForm({
  arrived,
}: {
  /** What another app handed over to be sent. */
  arrived: Handed | null;
}) {
  const form = useTransfertForm(arrived);
  const { phase, picked, draft, handed, add } = form;
  const isChoosing = phase._tag === "Idle" || phase._tag === "Chosen";
  const isOver = useDroppedFiles((files) => {
    if (isChoosing) add(files);
  });

  switch (phase._tag) {
    case "Idle":
      return <FirstFiles isOver={isOver} onPick={add} />;
    case "Chosen":
      return (
        <div className={column}>
          <ChosenFiles
            draft={draft}
            files={picked}
            onAdd={add}
            onDraft={form.setDraft}
            onRemove={form.remove}
            onSend={() => void form.upload()}
            phase={phase}
          />
          {handed ? <BackToApp handed={handed} /> : null}
        </div>
      );
    case "Uploading":
      return (
        <div className={column}>
          <SendingProgress picked={picked} />
          <PickedFiles picked={picked} />
        </div>
      );
    case "Done":
      return <SentFiles form={form} phase={phase} />;
  }
}
