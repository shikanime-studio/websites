import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** How much of the room is taken. */
export function DriveUsage() {
  const t = useWords();
  const language = useLanguage();
  const { atoms } = useDrivePlace();
  const usage = AsyncResult.getOrElse(useAtomValue(atoms.usage), () => null);
  if (!usage) return null;
  return (
    <ProgressBar
      formatValueLabel={() =>
        t("drive.usage", {
          used: formatBytes(usage.used, language),
          quota: formatBytes(usage.quota, language),
        })
      }
      hasValueLabel
      label={t("drive.used")}
      max={usage.quota}
      value={usage.used}
    />
  );
}
