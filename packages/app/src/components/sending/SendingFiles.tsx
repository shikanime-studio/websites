import type { SendStep } from "../../sending/files";
import { Button } from "@astryxdesign/core/Button";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { useSendingWords } from "../../sending/words";

/** How far the files are, first in the app and then on their way. */
export function SendingFiles({
  step,
  count,
  onStop,
}: {
  step: SendStep;
  count: number;
  onStop: () => void;
}) {
  const t = useSendingWords();
  const language = useLanguage();
  const isSending = step._tag === "Sending";
  const amount = (value: number) =>
    isSending ? formatBytes(value, language) : String(value);
  return (
    <div className="flex flex-col gap-4">
      <ProgressBar
        formatValueLabel={() =>
          t("sending.done", {
            done: amount(step.done),
            total: amount(step.total),
          })
        }
        hasValueLabel
        label={t(isSending ? "sending.uploading" : "sending.preparing", {
          count,
        })}
        max={step.total}
        value={step.done}
      />
      <Button
        label={t("sending.stop")}
        onClick={onStop}
        variant="secondary"
        width="100%"
      />
    </div>
  );
}
