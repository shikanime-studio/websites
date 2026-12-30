import type { Drive } from "../../lib/drive/drives";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import {
  useAtom,
  useAtomMount,
  useAtomSet,
  useAtomValue,
} from "@effect/atom-react";
import { StudioLeavingLink } from "@shikanime-studio/design";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Fragment, useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  connectDriveAtom,
  connectedDriveAtom,
  disconnectDriveAtom,
  prepareDriveAtom,
} from "../../lib/drive/drive-atoms";
import { drivesAtom } from "../../lib/plugins/plugin-atoms";

/** Connecting uploads nothing: each folder is turned on by itself. */
export function DriveSettings() {
  const connected = useAtomValue(connectedDriveAtom);
  return (
    <StudioSettingsRows>
      {connected ? <Connected drive={connected} /> : <ChooseDrive />}
    </StudioSettingsRows>
  );
}

function Connected({ drive: { name } }: { drive: Drive }) {
  const t = useWords();
  const disconnect = useAtomSet(disconnectDriveAtom);
  const isChoice = useAtomValue(drivesAtom).length > 1;
  return (
    <StudioSetting
      hint={
        isChoice
          ? t("drive.connectedNamed", { drive: name })
          : t("drive.connected")
      }
      name={name}
    >
      <Button
        label={t("drive.disconnect")}
        onClick={() => disconnect()}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

/** One for each drive that there is. */
function ChooseDrive() {
  const t = useWords();
  const drives = useAtomValue(drivesAtom);
  const [connecting, connect] = useAtom(connectDriveAtom);
  const [chosen, setChosen] = useState<Drive | null>(null);
  const isChoice = drives.length > 1;
  const hasFailed = !connecting.waiting && AsyncResult.isFailure(connecting);
  return drives.map((drive) => (
    <Fragment key={drive.id}>
      <PrepareDrive drive={drive} />
      <StudioSetting
        below={
          hasFailed && chosen?.id === drive.id ? (
            <NotConnected drive={drive} />
          ) : null
        }
        hint={t(isChoice ? "drive.whyAny" : "drive.why")}
        name={drive.name}
      >
        <Button
          isDisabled={connecting.waiting}
          label={
            isChoice
              ? t("drive.connectNamed", { drive: drive.name })
              : t("drive.connect")
          }
          onClick={() => {
            setChosen(drive);
            connect(drive);
          }}
          size="sm"
          variant="secondary"
        />
      </StudioSetting>
    </Fragment>
  ));
}

/** So that a window of its own opens at the click. */
function PrepareDrive({ drive }: { drive: Drive }) {
  useAtomMount(prepareDriveAtom(drive));
  return null;
}

function NotConnected({ drive: { page, says } }: { drive: Drive }) {
  const t = useWords();
  return (
    <Banner
      description={
        says.signIn ? (
          <StudioLeavingLink href={page} target="_blank">
            {t(says.signIn)}
          </StudioLeavingLink>
        ) : undefined
      }
      status="warning"
      title={t(says.notConnected)}
    />
  );
}
