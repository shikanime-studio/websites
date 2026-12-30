import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";

const FullSize = "full";
const Sizes = [FullSize, "4096", "2048", "1080"];

/** How long the longest side is, or as it was taken. */
export function SizeChoice() {
  const t = useWords();
  const [{ longEdge }, change] = useAtom(settledOptionsAtom);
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
      value={Number.isFinite(longEdge) ? String(longEdge) : FullSize}
      onChange={(value) =>
        change({ longEdge: value === FullSize ? undefined : Number(value) })
      }
    />
  );
}
