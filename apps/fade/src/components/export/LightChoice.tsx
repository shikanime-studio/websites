import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { formats, Headrooms } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";
import { exporterOf } from "../../lib/export/exporters";

/** Whether what is brighter than white is kept, and how much of it. */
export function LightChoice() {
  const t = useWords();
  const [{ type, range, headroom }, change] = useAtom(settledOptionsAtom);
  const isHigh = range === "high";
  return (
    <>
      <Switch
        label={t("export.hdr")}
        labelPosition="start"
        labelSpacing="spread"
        description={t("export.hdrHint")}
        isDisabled={formats[type].high === null}
        disabledMessage={t("export.noHdr", { format: exporterOf(type).name })}
        value={isHigh}
        onChange={(isOn) => change({ range: isOn ? "high" : "standard" })}
      />
      {isHigh && (
        <Selector
          label={t("export.headroom")}
          options={Headrooms.map((stops) => ({
            value: String(stops),
            label: t("export.stops", { count: stops }),
          }))}
          value={String(headroom)}
          onChange={(value) => change({ headroom: Number(value) })}
        />
      )}
    </>
  );
}
