import { Banner } from "@astryxdesign/core/Banner";
import { Link } from "@astryxdesign/core/Link";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Cloud } from "lucide-react";
import { TRANSFERT_SITE } from "../lib/config";
import {
  driveFolderAtom,
  isDriveConnectedAtom,
  setSyncAtom,
  syncStateAtom,
} from "../lib/drive-atoms";
import { syncNotices, syncStatus } from "../lib/drive-message";
import { openPlaceAtom } from "../lib/ui-atoms";
import { CollapsibleSection } from "./CollapsibleSection";

/** Many notices say the same thing: something is wrong with the drive. */
const MaxNotices = 3;

/** Syncs the open folder with the drive, for who connected one. */
export function DriveSection() {
  const isConnected = useAtomValue(isDriveConnectedAtom);
  const place = useAtomValue(openPlaceAtom);
  const folder = useAtomValue(driveFolderAtom);
  const state = useAtomValue(syncStateAtom);
  const [setting, setSync] = useAtom(setSyncAtom);
  if (!isConnected || !place) return null;

  const isOn = folder !== null;
  const notices = isOn ? syncNotices(state) : [];
  return (
    <CollapsibleSection
      title="Drive"
      id="sidebarSectionCollapsedDrive"
      icon={Cloud}
    >
      <div className="flex flex-col gap-3">
        <Switch
          label={place.isOwn ? "Sync these photos" : "Sync this folder"}
          description="Uploads its photos and edits to your drive in Transfert."
          isLoading={setting.waiting}
          onChange={(value) => setSync(value)}
          value={isOn}
        />
        {isOn && (
          <>
            <Text role="status" type="supporting">
              {syncStatus(state)}
            </Text>
            <Link href={`${TRANSFERT_SITE}/drive`} isExternalLink>
              Open the drive
            </Link>
          </>
        )}
        {AsyncResult.isFailure(setting) && !setting.waiting && (
          <Banner status="error" title="The drive did not answer. Try again." />
        )}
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
