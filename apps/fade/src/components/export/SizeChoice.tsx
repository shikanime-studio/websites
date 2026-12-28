import { Selector } from "@astryxdesign/core/Selector";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  exportOptionsAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";

const FullSize = "full";
const Sizes = [FullSize, "4096", "2048", "1080"];

/** How long the longest side is, or as it was taken. */
export function SizeChoice() {
  const t = useWords();
  const { type, quality, longEdge } = useAtomValue(usedOptionsAtom);
  const setOptions = useAtomSet(exportOptionsAtom);
  return (
    <Selector
      label={t("export.longest")}
      options={Sizes.map((value) => ({
        value,
        label:
          value === FullSize
            ? t("export.full")
            : t("export.pixels", { size: value }),
      }))}
      value={longEdge ? String(longEdge) : FullSize}
      onChange={(value) =>
        setOptions({
          ...{ type, quality },
          ...(value && value !== FullSize && { longEdge: Number(value) }),
        })
      }
    />
  );
}
