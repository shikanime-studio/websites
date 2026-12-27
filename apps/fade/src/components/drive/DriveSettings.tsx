import type { Drive } from "../../lib/drive/drives";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import {
  useAtom,
  useAtomMount,
  useAtomSet,
  useAtomValue,
} from "@effect/atom-react";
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
  const t = useWords();
  const connected = useAtomValue(connectedDriveAtom);
  const disconnect = useAtomSet(disconnectDriveAtom);
  const isChoice = useAtomValue(drivesAtom).length > 1;

  if (!connected) return <ChooseDrive />;
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-secondary text-xs opacity-80">
        {isChoice
          ? t("drive.connectedNamed", { drive: connected.name })
          : t("drive.connected")}
      </p>
      <Button
        label={t("drive.disconnect")}
        onClick={() => disconnect()}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}

/** So that a window of its own opens at the click. */
function PrepareDrive({ drive }: { drive: Drive }) {
  useAtomMount(prepareDriveAtom(drive));
  return null;
}

function ChooseDrive() {
  const t = useWords();
  const drives = useAtomValue(drivesAtom);
  const [connecting, connect] = useAtom(connectDriveAtom);
  const [chosen, setChosen] = useState<Drive | null>(null);
  const isChoice = drives.length > 1;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-secondary flex-1 basis-48 text-xs opacity-80">
          {t(isChoice ? "drive.whyAny" : "drive.why")}
        </p>
        <div className="flex flex-wrap gap-2">
          {drives.map((drive) => (
            <Fragment key={drive.id}>
              <PrepareDrive drive={drive} />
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
            </Fragment>
          ))}
        </div>
      </div>
      {chosen && !connecting.waiting && AsyncResult.isFailure(connecting) && (
        <NotConnected drive={chosen} />
      )}
    </div>
  );
}

function NotConnected({ drive: { page, says } }: { drive: Drive }) {
  const t = useWords();
  return (
    <Banner
      description={
        says.signIn ? (
          <Link href={page} isExternalLink>
            {t(says.signIn)}
          </Link>
        ) : undefined
      }
      status="warning"
      title={t(says.notConnected)}
    />
  );
}
