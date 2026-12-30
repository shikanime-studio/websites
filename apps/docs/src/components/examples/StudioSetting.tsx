import { Switch } from "@astryxdesign/core/Switch";
import {
  StudioSetting,
  StudioSettingsRows,
  StudioSettingWay,
} from "@shikanime-studio/design/settings";
import { useState } from "react";

export default function Example() {
  const [isSyncing, setIsSyncing] = useState(true);
  return (
    <StudioSettingsRows>
      <StudioSetting hint="Edits go to your drive as you make them" name="Sync">
        <Switch
          isLabelHidden
          label="Sync"
          onChange={setIsSyncing}
          value={isSyncing}
        />
      </StudioSetting>
      <StudioSettingWay
        hint="Every file that is kept there"
        href="https://transfert.shikanime.studio/drive"
        name="Your drive"
      />
    </StudioSettingsRows>
  );
}
