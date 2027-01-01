import type { Drive } from "../../lib/drive/drives";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomMount, useAtomValue } from "@effect/atom-react";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  connectDriveAtom,
  connectedDriveAtom,
  disconnectDriveAtom,
  prepareDriveAtom,
} from "../../lib/drive/drive-atoms";
import { drivesAtom } from "../../lib/plugins/plugin-atoms";
import { NotConnected } from "./NotConnected";

/** Connecting uploads nothing: each folder is turned on by itself. */
export function DriveSettings() {
  const connected = useAtomValue(connectedDriveAtom);
  const drives = useAtomValue(drivesAtom);
  return (
    <StudioSettingsRows>
      {connected ? (
        <Connected drive={connected} />
      ) : (
        drives.map((drive) => <Offered key={drive.id} drive={drive} />)
      )}
    </StudioSettingsRows>
  );
}

function Connected({ drive: { name } }: { drive: Drive }) {
  const t = useWords();
  const [leaving, disconnect] = useAtom(disconnectDriveAtom);
  return (
    <StudioSetting hint={t("drive.connected")} name={name}>
      <Button
        isLoading={leaving.waiting}
        label={t("drive.disconnect")}
        onClick={() => disconnect()}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

function Offered({ drive }: { drive: Drive }) {
  const t = useWords();
  const [connecting, connect] = useAtom(connectDriveAtom);
  const hasFailed = !connecting.waiting && AsyncResult.isFailure(connecting);
  return (
    <>
      <PrepareDrive drive={drive} />
      <StudioSetting
        below={hasFailed ? <NotConnected drive={drive} /> : null}
        hint={t("drive.why")}
        name={drive.name}
      >
        <Button
          isLoading={connecting.waiting}
          label={t("drive.connect")}
          onClick={() => connect(drive)}
          size="sm"
          variant="secondary"
        />
      </StudioSetting>
    </>
  );
}

/** So that a window of its own opens at the click. */
function PrepareDrive({ drive }: { drive: Drive }) {
  useAtomMount(prepareDriveAtom(drive));
  return null;
}
