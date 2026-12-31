import { NumberInput } from "@astryxdesign/core/NumberInput";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useExportedSize } from "../../hooks/export/useExportedSize";
import { useWords } from "../../i18n/messages";
import {
  exportedItemsAtom,
  settledOptionsAtom,
} from "../../lib/export/export-atoms";

/** What screens and posts ask for, along the longest side. */
const UsualSides = [2048, 1080];
const LongestSide = 30_000;
const Full = "full";

/** How large the file is: all of the photo, or up to a longest side. */
export function SizeChoice() {
  const t = useWords();
  const [{ longEdge }, change] = useAtom(settledOptionsAtom);
  const side = Number.isFinite(longEdge) ? longEdge : null;
  const upTo = (to: number | null) => change({ longEdge: to ?? undefined });
  return (
    <div role="group" aria-label={t("export.sizes")} className="flex flex-col">
      <Text type="label">{t("export.sizes")}</Text>
      <SegmentedControl
        className="mt-1"
        label={t("export.sizes")}
        layout="fill"
        value={side === null ? Full : `${side}`}
        onChange={(value) => upTo(value === Full ? null : Number(value))}
      >
        <SegmentedControlItem value={Full} label={t("export.full")} />
        {UsualSides.map((usual) => (
          <SegmentedControlItem
            key={usual}
            value={`${usual}`}
            label={`${usual}`}
          />
        ))}
      </SegmentedControl>
      <div className="mt-2 grid grid-cols-2 items-center gap-3">
        <NumberInput
          hasClear
          isIntegerOnly
          isLabelHidden
          label={t("export.longestSide")}
          max={LongestSide}
          min={1}
          onChange={upTo}
          placeholder={t("export.longestSide")}
          units={side === null ? null : t("export.pixelUnit")}
          value={side}
        />
        <ExportedSize />
      </div>
    </div>
  );
}

/** What becomes of the photo. Several have a size each. */
function ExportedSize() {
  const t = useWords();
  const size = useExportedSize();
  const isAlone = useAtomValue(exportedItemsAtom).length === 1;
  if (!size || !isAlone) return null;
  return <Text type="supporting">{t("export.size", { ...size })}</Text>;
}
