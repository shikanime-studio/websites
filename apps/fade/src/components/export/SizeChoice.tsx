import type { ResizeBy } from "@shikanime-studio/images";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import { FullSize } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";

/** What each starts with, and the most that makes sense. */
const Usual = {
  long: { to: 2048, most: 30_000 },
  short: { to: 1080, most: 30_000 },
  megapixels: { to: 12, most: 200 },
  percent: { to: 50, most: 100 },
} as const;

const Ways: readonly ResizeBy[] = ["long", "short", "megapixels", "percent"];

/** How large the file is, or as the photo was taken. */
export function SizeChoice() {
  const t = useWords();
  const [{ resize }, change] = useAtom(settledOptionsAtom);
  const { by, to } = resize;
  const isFull = by === FullSize.by && to >= FullSize.to;
  const isSide = by === "long" || by === "short";
  return (
    <div className="grid grid-cols-2 items-end gap-3">
      <Selector
        label={t("export.resize")}
        options={[
          { value: "full", label: t("export.resize.full") },
          ...Ways.map((way) => ({
            ...{ value: way, label: t(`export.resize.${way}`) },
          })),
        ]}
        value={isFull ? "full" : by}
        onChange={(value) => {
          const way = Ways.find((one) => one === value);
          change({
            resize: way ? { by: way, to: Usual[way].to } : undefined,
            longEdge: undefined,
          });
        }}
      />
      {!isFull && (
        <NumberInput
          label={t(`export.resize.${by}`)}
          isLabelHidden
          min={by === "megapixels" ? 0.1 : 1}
          max={Usual[by].most}
          step={by === "megapixels" ? 0.1 : 1}
          units={isSide ? t("export.pixelUnit") : by === "percent" ? "%" : "MP"}
          value={to}
          onChange={(value) => change({ resize: { by, to: value } })}
        />
      )}
    </div>
  );
}
