import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { exportProgressAtom } from "../../lib/export/export-atoms";

/** How far an export of several photos is. One photo is quick. */
export function ExportingStatus() {
  const t = useWords();
  const progress = useAtomValue(exportProgressAtom);
  if (!progress || progress.of < 2) return null;
  return (
    <Text>{t("export.exporting", { at: progress.at, of: progress.of })}</Text>
  );
}
