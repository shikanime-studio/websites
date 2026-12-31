import type { AskedFor } from "@shikanime-studio/transfert-sdk/requests";
import type { Said } from "./AnswerFields";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioFilePicker } from "@shikanime-studio/design";
import { SendingFiles } from "@shikanime-studio/foundation/sending/sending-files";
import { useState } from "react";
import { useAnswering } from "../../hooks/requests/useAnswering";
import { useDay } from "../../hooks/useDay";
import { useDroppedFiles } from "../../hooks/useDroppedFiles";
import { useWords } from "../../i18n/messages";
import { PickedFiles } from "../sending/PickedFiles";
import { AnswerFields } from "./AnswerFields";

/** Sends files to who asked for them. It takes no account. */
export function AnswerForm({ asked }: { asked: AskedFor }) {
  const { stage, files, choose, send, stop } = useAnswering(asked.id);
  const [said, setSaid] = useState<Said>({ from: null, message: "" });
  switch (stage._tag) {
    case "Working":
      return (
        <SendingFiles count={files.length} onStop={stop} step={stage.step} />
      );
    case "Sent":
      return (
        <AnswerSent
          count={stage.count}
          name={asked.from}
          onMore={() => {
            choose([]);
            setSaid({ ...said, message: "" });
          }}
        />
      );
    case "Writing":
      return (
        <div className="flex w-full flex-col gap-4">
          <WhatIsAsked asked={asked} />
          <AnswerFiles files={files} onChoose={choose} />
          {files.length > 0 ? (
            <AnswerFields
              failure={stage.failure}
              name={asked.from}
              onSaid={setSaid}
              onSend={send}
              said={said}
            />
          ) : null}
        </div>
      );
  }
}

function WhatIsAsked({
  asked: { from: name, message, expiresAt },
}: {
  asked: AskedFor;
}) {
  const t = useWords();
  const day = useDay();
  return (
    <>
      <Text color="secondary">
        {`${t("answer.lead", { name })} ${t("answer.until", { date: day(expiresAt) })}`}
      </Text>
      {message ? (
        <p className="border-border m-0 border-l-2 pl-3 break-words whitespace-pre-wrap">
          {message}
        </p>
      ) : null}
    </>
  );
}

function AnswerFiles({
  files,
  onChoose,
}: {
  files: readonly File[];
  onChoose: (files: readonly File[]) => void;
}) {
  const t = useWords();
  const hasSome = files.length > 0;
  const add = (more: readonly File[]) => {
    if (more.length > 0) onChoose([...files, ...more]);
  };
  const isOver = useDroppedFiles(add);
  return (
    <div
      className={`border-border flex w-full flex-col gap-3 border border-dashed p-4 ${isOver ? "bg-surface" : ""}`}
    >
      <PickedFiles
        onRemove={(index) => onChoose(files.filter((_, at) => at !== index))}
        picked={files}
      />
      <StudioFilePicker
        width="100%"
        label={t(hasSome ? "send.more" : "send.choose")}
        onPick={add}
        variant={hasSome ? "secondary" : "primary"}
      />
      <span className="hidden text-center pointer-fine:block">
        <Text color="secondary" size="sm">
          {t("send.drop")}
        </Text>
      </span>
    </div>
  );
}

function AnswerSent({
  count,
  name,
  onMore,
}: {
  count: number;
  name: string;
  onMore: () => void;
}) {
  const t = useWords();
  return (
    <div className="flex w-full flex-col gap-3" role="status">
      <h2 className="studio-heading text-xl">{t("answer.sent", { name })}</h2>
      <Text color="secondary">{t("answer.sentBody", { count, name })}</Text>
      <Button
        label={t("answer.more")}
        onClick={onMore}
        variant="secondary"
        width="100%"
      />
    </div>
  );
}
