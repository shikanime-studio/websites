import type { MessageKey } from "../../i18n/messages";
import type { Exported } from "../../lib/export/export-each";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** How many photos arrived, and how many did not. */
export function ExportedText({
  exported: { saved, failed },
  words,
}: {
  exported: Exported;
  words: MessageKey;
}) {
  const t = useWords();
  return (
    <Text>
      {t(words, { count: saved.length })}
      {failed > 0 && ` ${t("export.notSaved", { count: failed })}`}
    </Text>
  );
}
