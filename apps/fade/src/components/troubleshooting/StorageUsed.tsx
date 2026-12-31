import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { storageAtom } from "../../lib/troubleshooting/troubleshooting-atoms";

/** How full the room is that the browser gives Fade. */
export function StorageUsed() {
  const t = useWords();
  const language = useLanguage();
  const storage = getOrElse(useAtomValue(storageAtom), () => null);
  return (
    <ProgressBar
      formatValueLabel={() =>
        storage
          ? t("trouble.storageUsed", {
              used: FileSize.format(storage.used, language),
              most: FileSize.format(storage.most, language),
            })
          : "–"
      }
      hasValueLabel
      label={t("trouble.storage")}
      max={storage?.most ?? 1}
      value={storage?.used ?? 0}
    />
  );
}
