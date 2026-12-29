import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  exportOptionsAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";
import { exporterOf } from "../../lib/export/exporters";
import { Slider } from "../controls/Slider";

/** How much may be lost for a smaller file, where the format has a say. */
export function QualityChoice() {
  const t = useWords();
  const options = useAtomValue(usedOptionsAtom);
  const setOptions = useAtomSet(exportOptionsAtom);
  return exporterOf(options.type).hasQuality ? (
    <Slider
      label={t("export.quality")}
      min={0.1}
      max={1}
      step={0.01}
      value={options.quality}
      onChange={(quality) => setOptions({ ...options, quality })}
    />
  ) : null;
}
