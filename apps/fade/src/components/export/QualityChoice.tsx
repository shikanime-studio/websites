import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { formats } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";
import { Slider } from "../controls/Slider";

/** How much may be lost for a smaller file, where the format has a say. */
export function QualityChoice() {
  const t = useWords();
  const [{ type, quality, loss }, change] = useAtom(settledOptionsAtom);
  return (
    <>
      {formats[type].losses.length > 1 && (
        <Switch
          label={t("export.lossless")}
          labelPosition="start"
          labelSpacing="spread"
          value={loss === "none"}
          onChange={(isOn) => change({ loss: isOn ? "none" : "some" })}
        />
      )}
      {loss === "some" && (
        <Slider
          label={t("export.quality")}
          min={0.1}
          max={1}
          step={0.01}
          value={quality}
          onChange={(value) => change({ quality: value })}
        />
      )}
    </>
  );
}
