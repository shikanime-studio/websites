import { StudioSettingsRows } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { RestartEngine } from "./RestartEngine";
import { TroubleDetails } from "./TroubleDetails";
import { TroubleGraphs } from "./TroubleGraphs";
import { TroubleReport } from "./TroubleReport";
import { TroubleSigns } from "./TroubleSigns";

/** The same as the panel in the editor, which phones have no room for. */
export function TroubleshootingSettings() {
  const t = useWords();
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
        <div className="px-4 py-3">
          <TroubleDetails />
        </div>
      </StudioSettingsRows>
    </>
  );
}
