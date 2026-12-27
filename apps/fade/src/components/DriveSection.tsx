import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useModal } from "../hooks/useModal";
import {
  connectedDriveAtom,
  driveFolderAtom,
  setSyncAtom,
  syncStateAtom,
} from "../lib/drive-atoms";
import { isSignedOut, syncNotices, syncStatus } from "../lib/drive-message";
import { Drives } from "../lib/drives";
import { isInDrive } from "../lib/place";
import { openPlaceAtom } from "../lib/ui-atoms";
import { CollapsibleSection } from "./CollapsibleSection";
import { ConnectGoogle } from "./ConnectGoogle";
import { toolIcon } from "./icons";

/** Many notices say the same thing: something is wrong with the drive. */
const MaxNotices = 3;

/** Syncs the open folder with the drive, for who connected one. */
export function DriveSection() {
  const connected = useAtomValue(connectedDriveAtom);
  const place = useAtomValue(openPlaceAtom);
  const folder = useAtomValue(driveFolderAtom);
  const state = useAtomValue(syncStateAtom);
  const [setting, setSync] = useAtom(setSyncAtom);
  const { setModal } = useModal();
  if (!connected || !place) return null;

  const isOn = folder !== null;
  const kind = folder?.kind ?? connected;
  const isThere = isInDrive(place.kept);
  const notices = isOn ? syncNotices(state, kind) : [];
  return (
    <CollapsibleSection
      title="Drive"
      id="sidebarSectionCollapsedDrive"
      icon={toolIcon("drive")}
    >
      <div className="flex flex-col gap-3">
        {isThere ? (
          <Text>This folder is in your drive. Your edits are saved there.</Text>
        ) : (
          <Switch
            label={place.isOwn ? "Sync these photos" : "Sync this folder"}
            description={`Uploads its photos and edits to ${Drives[kind].name}.`}
            isLoading={setting.waiting}
            onChange={(value) => setSync(value)}
            value={isOn}
          />
        )}
        {isOn && (
          <>
            <Text role="status" type="supporting">
              {syncStatus(state)}
            </Text>
            <Link href={Drives[kind].page} isExternalLink>
              Open the drive
            </Link>
          </>
        )}
        <Button
          label={isThere ? "Open another folder" : "Open from drive"}
          onClick={() => setModal("drive")}
          size="sm"
          variant="secondary"
          width="100%"
        />
        {AsyncResult.isFailure(setting) && !setting.waiting && (
          <Banner status="error" title="The drive did not answer. Try again." />
        )}
        {isOn && kind === "google" && isSignedOut(state) && <ConnectGoogle />}
        {notices.slice(0, MaxNotices).map((notice) => (
          <Banner key={notice} status="warning" title={notice} />
        ))}
        {notices.length > MaxNotices && (
          <Text type="supporting">
            {`And ${notices.length - MaxNotices} more like this`}
          </Text>
        )}
      </div>
    </CollapsibleSection>
  );
}
