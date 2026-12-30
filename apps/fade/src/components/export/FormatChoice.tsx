import { Selector } from "@astryxdesign/core/Selector";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { ExportFormatSchema } from "@shikanime-studio/images";
import { Schema } from "effect";
import { useWords } from "../../i18n/messages";
import {
  settledOptionsAtom,
  unwritableAtom,
} from "../../lib/export/export-atoms";
import { exportersAtom } from "../../lib/plugins/plugin-atoms";

const isFormat = Schema.is(ExportFormatSchema);

/** The kinds of file. One that this browser can't write says why not. */
export function FormatChoice() {
  const t = useWords();
  const [{ type }, change] = useAtom(settledOptionsAtom);
  const exporters = useAtomValue(exportersAtom);
  const unwritable = useAtomValue(unwritableAtom);
  return (
    <Selector
      label={t("export.format")}
      options={exporters.map(({ id, name }) => {
        const whyNot = unwritable.get(id);
        return {
          ...{ value: id, label: name },
          description: t(whyNot ?? `export.about.${id}`),
          disabled: whyNot !== undefined,
        };
      })}
      value={type}
      onChange={(value) => {
        if (isFormat(value)) change({ type: value });
      }}
    />
  );
}
