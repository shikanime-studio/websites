import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { brushAtom } from "../../lib/masks/brush-atoms";
import { Slider } from "../controls/Slider";

/** How the next stroke over the photo paints. */
export function BrushControls() {
  const t = useWords();
  const [brush, setBrush] = useAtom(brushAtom);
  const isPhone = useIsPhone();
  return (
    <>
      <Slider
        label={t("step.brushSize")}
        min={0.005}
        max={0.3}
        step={0.005}
        value={brush.size}
        onChange={(size) => setBrush({ ...brush, size })}
      />
      <Slider
        label={t("step.brushSoftness")}
        min={0}
        max={1}
        step={0.01}
        value={brush.softness}
        onChange={(softness) => setBrush({ ...brush, softness })}
      />
      <Switch
        label={t("step.erase")}
        value={brush.erase}
        onChange={(erase) => setBrush({ ...brush, erase })}
      />
      <Text type="supporting">
        {t(isPhone ? "step.paintPhone" : "step.paint")}
      </Text>
    </>
  );
}
