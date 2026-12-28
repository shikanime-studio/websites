import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { ExportFormatSchema } from "@shikanime-studio/images";
import { Schema } from "effect";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import {
  exportOptionsAtom,
  unwritableAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";
import { exportersAtom } from "../../lib/plugins/plugin-atoms";

const isFormat = Schema.is(ExportFormatSchema);

/** The kinds of file. One that this browser can't write says why not. */
export function FormatChoice() {
  const t = useWords();
  const options = useAtomValue(usedOptionsAtom);
  const setOptions = useAtomSet(exportOptionsAtom);
  const exporters = useAtomValue(exportersAtom);
  const unwritable = useAtomValue(unwritableAtom);
  const whyNot = useId();
  return (
    <>
      <SegmentedControl
        aria-describedby={unwritable.size > 0 ? whyNot : undefined}
        label={t("export.format")}
        value={options.type}
        onChange={(value) => {
          if (isFormat(value)) setOptions({ ...options, type: value });
        }}
      >
        {exporters.map(({ id, name }) => (
          <SegmentedControlItem
            key={id}
            value={id}
            label={name}
            isDisabled={unwritable.has(id)}
          />
        ))}
      </SegmentedControl>
      {unwritable.size > 0 && (
        <div id={whyNot} className="text-secondary text-xs">
          {Array.from(unwritable, ([id, advice]) => (
            <p key={id} className="m-0">
              {t(advice)}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
