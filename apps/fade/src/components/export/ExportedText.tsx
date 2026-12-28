import type { MessageKey } from "../../i18n/messages";
import type { Exported } from "../../lib/export/export-each";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** One photo by its name, and several by how many there are. */
export function ExportedText({
  exported: { saved, failed },
  one,
  many,
}: {
  exported: Exported;
  one: MessageKey;
  many: MessageKey;
}) {
  const t = useWords();
  const [name] = saved;
  if (failed === 0 && saved.length === 1 && name !== undefined) {
    return <Text>{t(one, { name })}</Text>;
  }
  return (
    <Text>
      {t(many, { count: saved.length })}
      {failed > 0 && ` ${t("export.notSaved", { count: failed })}`}
    </Text>
  );
}
