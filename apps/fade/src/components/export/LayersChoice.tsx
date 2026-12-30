import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { formats } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";

/** Whether the steps are in the file too, each as a layer. */
export function LayersChoice() {
  const t = useWords();
  const [{ type, range, layers }, change] = useAtom(settledOptionsAtom);
  const hasLayers = formats[type].layers.includes("steps");
  return (
    <Switch
      label={t("export.layers")}
      labelPosition="start"
      labelSpacing="spread"
      description={t("export.layersHint")}
      isDisabled={!hasLayers || range === "high"}
      disabledMessage={t(hasLayers ? "export.noLayersHdr" : "export.noLayers")}
      value={layers === "steps"}
      onChange={(isOn) => change({ layers: isOn ? "steps" : "none" })}
    />
  );
}
