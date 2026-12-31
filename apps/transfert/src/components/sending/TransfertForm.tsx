import type { Handed } from "../../lib/handover/handovers";
import { Text } from "@astryxdesign/core/Text";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { useDroppedFiles } from "../../hooks/useDroppedFiles";
import { useTransfertForm } from "../../hooks/useTransfertForm";
import { useWords } from "../../i18n/messages";
import { FromBoites } from "../boites/FromBoites";
import { LinkEmails } from "../emailing/LinkEmails";
import { BackToApp } from "../handover/BackToApp";
import { ChosenFiles } from "./ChosenFiles";
import { FilePicker } from "./FilePicker";
import { PickedFiles } from "./PickedFiles";
import { SendingProgress } from "./SendingProgress";

/** Picks files, says what they are, sends them, then gives the link to them. */
export function TransfertForm({
  maxBytes,
  arrived,
}: {
  maxBytes: number;
  /** What another app handed over to be sent. */
  arrived: Handed | null;
}) {
  const t = useWords();
  const form = useTransfertForm(maxBytes, arrived);
  const { phase, picked, draft, handed, add } = form;
  const isChoosing = phase._tag === "Idle" || phase._tag === "Chosen";
  const isOver = useDroppedFiles((files) => {
    if (isChoosing) add(files);
  });

  switch (phase._tag) {
    case "Idle":
      return (
        <div
          className={`border-border flex w-full flex-col gap-3 border border-dashed p-4 ${isOver ? "bg-surface" : ""}`}
        >
          <FilePicker label={t("send.choose")} onPick={add} variant="primary" />
          <FromBoites onPick={add} />
          <span className="hidden text-center pointer-fine:block">
            <Text color="secondary" size="sm">
              {t("send.drop")}
            </Text>
          </span>
        </div>
      );
    case "Chosen":
      return (
        <div className="flex w-full flex-col gap-3">
          <ChosenFiles
            draft={draft}
            files={picked}
            maxBytes={maxBytes}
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
        <div className="flex w-full flex-col gap-3">
          <SendingProgress picked={picked} />
          <PickedFiles picked={picked} />
        </div>
      );
    case "Done":
      return (
        <div className="flex w-full flex-col gap-3">
          <LinkReady
            hasPassword={phase.access === "password"}
            again={t("send.again")}
            onAgain={form.again}
            url={`${window.location.origin}/t/${phase.id}`}
          />
          {handed ? <BackToApp handed={handed} isSent /> : null}
          <LinkEmails id={phase.id} />
          <PickedFiles picked={picked} />
        </div>
      );
  }
}
