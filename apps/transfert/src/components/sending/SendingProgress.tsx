import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview";
import { useWords } from "../../i18n/messages";
import { progressAtom } from "../../lib/waiting/outbox";

/** How much of the files has gone. */
export function SendingProgress({ picked }: { picked: readonly File[] }) {
  const t = useWords();
  const language = useLanguage();
  const progress = useAtomValue(progressAtom);
  const total = picked.reduce((sum, { size }) => sum + size, 0);
  // Until the first byte goes, it still tells of the files before these.
  const sent = progress?.totalBytes === total ? progress.sentBytes : 0;
  return (
    <ProgressBar
      formatValueLabel={() =>
        t("send.progress", {
          done: formatBytes(sent, language),
          total: formatBytes(total, language),
        })
      }
      hasValueLabel
      label={t("send.uploading", { count: picked.length })}
      max={total}
      value={sent}
    />
  );
}
