import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { exportName } from "../../lib/export/export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  settledOptionsAtom,
} from "../../lib/export/export-atoms";
import { UsualPattern } from "../../lib/export/file-name";

/** The words that stand for something, as they are typed. */
const Words = { name: "{name}", number: "{number}", date: "{date}" };

/** What the files are called, with the first one as an example. */
export function NameChoice() {
  const t = useWords();
  const [pattern, setPattern] = useAtom(exportPatternAtom);
  const items = useAtomValue(exportedItemsAtom);
  const { type } = useAtomValue(settledOptionsAtom);
  const [first] = items;
  const named = { pattern, number: 1, of: items.length };
  return (
    <div className="flex flex-col gap-1">
      <TextInput
        label={t("export.name")}
        description={t("export.nameHint", Words)}
        placeholder={UsualPattern}
        value={pattern}
        onChange={setPattern}
      />
      {first && (
        <p className="text-secondary m-0 truncate text-xs">
          {t("export.nameLike", { name: exportName(first.name, type, named) })}
        </p>
      )}
    </div>
  );
}
