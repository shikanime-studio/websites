import type { Place } from "../../lib/projects/place";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { CloudOff } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { listingAtom } from "../../lib/photos/photo-atoms";
import { drivesAtom } from "../../lib/plugins/plugin-atoms";
import { driveOf, isInDrive } from "../../lib/projects/place";
import { ConnectAgain } from "./ConnectAgain";

/** The folder was in the drive, and is not there now. */
export function SilentDrive({ place }: { place: Place }) {
  const t = useWords();
  const again = useAtomRefresh(listingAtom(place));
  const { waiting: isReading } = useAtomValue(listingAtom(place));
  const drives = useAtomValue(drivesAtom);
  const drive = isInDrive(place.kept) ? driveOf(drives, place.kept) : null;
  return (
    <EmptyState
      title={t("drive.couldNotOpen", { name: place.name })}
      description={t(drive?.says.silent ?? "drive.noAnswer")}
      actions={
        <>
          {drive?.isRenewed && (
            <ConnectAgain
              drive={drive}
              label={t("drive.connectNamed", { drive: drive.name })}
              onConnected={again}
            />
          )}
          <Button
            isLoading={isReading}
            label={t("fade.tryAgain")}
            onClick={again}
            variant="primary"
          />
          <Button label={t("fade.projects")} href="/" variant="secondary" />
        </>
      }
      icon={<CloudOff className="h-16 w-16 opacity-30" />}
    />
  );
}
