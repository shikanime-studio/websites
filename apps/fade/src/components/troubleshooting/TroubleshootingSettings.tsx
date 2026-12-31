import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { isTroubleshootingAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { RestartEngine } from "./RestartEngine";
import { TroubleDetails } from "./TroubleDetails";
import { TroubleGraphs } from "./TroubleGraphs";
import { TroubleReport } from "./TroubleReport";
import { TroubleSigns } from "./TroubleSigns";

/** Whether all is well, what helps, and a switch for the panel that says the same in the editor. */
export function TroubleshootingSettings() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [isOn, turn] = useAtom(isTroubleshootingAtom);
  return (
    <>
      <StudioSettingsRows>
        <TroubleSigns />
        <div className="px-4 py-3">
          <TroubleGraphs />
        </div>
      </StudioSettingsRows>
      <StudioSettingsRows label={t("trouble.help")}>
        <RestartEngine />
        <TroubleReport />
      </StudioSettingsRows>
      <StudioSettingsRows>
        <StudioSetting
          hint={isPhone && t("trouble.panelPhone")}
          name={t("trouble.panel")}
        >
          <Switch
            isDisabled={isPhone}
            isLabelHidden
            label={t("trouble.panel")}
            onChange={(value) => turn(value)}
            value={isOn}
          />
        </StudioSetting>
        <div className="px-4 py-3">
          <TroubleDetails />
        </div>
      </StudioSettingsRows>
    </>
  );
}
