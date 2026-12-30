import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { roomAtom } from "../../lib/files/files-atoms";

/** How much of the room is taken, where there is an end to it. */
export function RoomUsed() {
  const t = useWords();
  const language = useLanguage();
  const box = AsyncResult.getOrElse(useAtomValue(roomAtom), () => null);
  if (!box) return null;
  const used = FileSize.format(box.used, language);
  if (box.quota === null) {
    return <Text size="sm">{t("files.usedOnly", { used })}</Text>;
  }
  const quota = FileSize.format(box.quota, language);
  return (
    <ProgressBar
      formatValueLabel={() => t("files.usage", { used, quota })}
      hasValueLabel
      label={t("files.used")}
      max={box.quota}
      value={box.used}
    />
  );
}
