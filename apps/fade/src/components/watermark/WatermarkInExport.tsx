import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { hasWatermarkAtom } from "../../lib/watermark/watermark-atoms";
import { WatermarkChoices } from "./WatermarkChoices";

/** What is put on the photos, with the rest of how they leave. */
export function WatermarkInExport() {
  const t = useWords();
  if (!useAtomValue(hasWatermarkAtom)) return null;
  return (
    <Collapsible
      defaultIsOpen={false}
      trigger={
        <span className="flex items-center pointer-coarse:min-h-10">
          {t("watermark")}
        </span>
      }
    >
      <div className="flex flex-col gap-4 pt-3">
        <WatermarkChoices />
      </div>
    </Collapsible>
  );
}
