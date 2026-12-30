import type { Say } from "../../i18n/messages";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom, useAtomValue } from "@effect/atom-react";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  doorStateAtom,
  letsInAtom,
  sharedCountAtom,
} from "../../lib/devices/device-atoms";
import { canOpenFolders } from "../../lib/photos/fs";
import { Needing } from "../attention/Needing";

/** Whether other devices may look at the folders here. */
export function DeviceSettings() {
  const t = useWords();
  const user = useStudioUser();
  const [letsIn, setLetsIn] = useAtom(letsInAtom);
  const isOn = letsIn === "on" && canOpenFolders();
  return (
    <StudioSettingsRows>
      <StudioSetting
        below={user && isOn ? <DoorStatus t={t} /> : null}
        hint={t("devices.letInWhy")}
        name={t("devices.letIn")}
      >
        <Needing of="folders">
          {(off) => (
            <Switch
              {...off}
              isDisabled={!user || off.isDisabled === true}
              isLabelHidden
              label={t("devices.letIn")}
              onChange={(value) => setLetsIn(value ? "on" : "off")}
              value={isOn}
            />
          )}
        </Needing>
      </StudioSetting>
      {user === null && (
        <StudioSetting name={t("devices.signIn")}>
          <SignInButton />
        </StudioSetting>
      )}
    </StudioSettingsRows>
  );
}

function DoorStatus({ t }: { readonly t: Say }) {
  const state = useAtomValue(doorStateAtom);
  const count = AsyncResult.getOrElse(
    useAtomValue(sharedCountAtom),
    () => null,
  );
  return (
    <p role="status" className="text-sm">
      {state === "open"
        ? count !== null && t("devices.open", { count })
        : t(`devices.${state}`)}
    </p>
  );
}
