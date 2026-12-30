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
import { TroubleRecord } from "./TroubleRecord";
import { TroubleReport } from "./TroubleReport";

/** All of it, and a switch for the panel that says the same in the editor. */
export function TroubleshootingSettings() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [isOn, turn] = useAtom(isTroubleshootingAtom);
  const why = t(isPhone ? "trouble.panelPhone" : "trouble.panelWhy");
  return (
    <>
      <StudioSettingsRows>
        <StudioSetting hint={why} name={t("trouble.panel")}>
          <Switch
            isDisabled={isPhone}
            isLabelHidden
            label={t("trouble.panel")}
            onChange={(value) => turn(value)}
            value={isOn}
          />
        </StudioSetting>
        <RestartEngine />
        <TroubleReport />
      </StudioSettingsRows>
      <StudioSettingsRows>
        <TroubleRecord />
      </StudioSettingsRows>
    </>
  );
}
