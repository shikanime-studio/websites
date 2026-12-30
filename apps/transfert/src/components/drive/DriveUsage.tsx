import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** How much of the room is taken, where there is an end to it. */
export function DriveUsage() {
  const t = useWords();
  const language = useLanguage();
  const { atoms } = useDrivePlace();
  const usage = AsyncResult.getOrElse(useAtomValue(atoms.usage), () => null);
  if (!usage) return null;
  const used = FileSize.format(usage.used, language);
  if (usage.quota === null) {
    return <Text size="sm">{t("drive.usedOnly", { used })}</Text>;
  }
  const quota = FileSize.format(usage.quota, language);
  return (
    <ProgressBar
      formatValueLabel={() => t("drive.usage", { used, quota })}
      hasValueLabel
      label={t("drive.used")}
      max={usage.quota}
      value={usage.used}
    />
  );
}
