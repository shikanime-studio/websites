import { Switch } from "@astryxdesign/core/Switch";
import {
  StudioSetting,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { useState } from "react";

export default function Example() {
  const [isSyncing, setIsSyncing] = useState(true);
  return (
    <StudioSettingsGroup hint="Where your edits are kept" title="Drive">
      <StudioSetting hint="Edits go to your drive as you make them" name="Sync">
        <Switch
          isLabelHidden
          label="Sync"
          onChange={setIsSyncing}
          value={isSyncing}
        />
      </StudioSetting>
    </StudioSettingsGroup>
  );
}
