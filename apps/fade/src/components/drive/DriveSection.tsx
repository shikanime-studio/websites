import type { MessageKey } from "../../i18n/messages";
import type { Drive } from "../../lib/drive/drives";
import type { Place } from "../../lib/projects/place";
import { Banner } from "@astryxdesign/core/Banner";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioLeavingLink } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  connectedDriveAtom,
  driveFolderAtom,
  setSyncAtom,
  syncStateAtom,
  waitingAtom,
} from "../../lib/drive/drive-atoms";
import {
  isSignedOut,
  syncNotices,
  syncStatus,
  waitingNotice,
} from "../../lib/drive/drive-message";
import { toolIcon } from "../../lib/icons";
import { isInDrive, isProject } from "../../lib/projects/place";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { ConnectAgain } from "./ConnectAgain";

/** Many notices say the same thing: something is wrong with the drive. */
const MaxNotices = 3;

const labelOf = ({ kept, isOwn }: Place): MessageKey => {
  if (isProject(kept)) return "drive.syncProject";
  return isOwn ? "drive.syncPhotos" : "drive.syncFolder";
};

/** Syncs the open photos with the drive, for who connected one. */
export function DriveSection() {
  const t = useWords();
  const why = useWhy();
  const connected = useAtomValue(connectedDriveAtom);
  const place = useAtomValue(openPlaceAtom);
  const folder = useAtomValue(driveFolderAtom);
  const waiting = useAtomValue(waitingAtom);
  const [setting, setSync] = useAtom(setSyncAtom);
  if (!connected || !place) return null;

  const drive = folder?.drive ?? connected;
  const isThere = isInDrive(place.kept);
  const kept = waitingNotice(waiting, connected, t);
  return (
    <CollapsibleSection
      title={t("drive")}
      id="sidebarSectionCollapsedDrive"
      icon={toolIcon("drive")}
    >
      <div className="flex flex-col gap-3">
        {isThere ? (
          <Text>{t("drive.isThere")}</Text>
        ) : (
          <Switch
            label={t(labelOf(place))}
            description={t("drive.syncHint", { drive: drive.name })}
            isLoading={setting.waiting}
            onChange={(value) => setSync(value)}
            value={folder !== null}
          />
        )}
        {folder && <SyncProgress drive={drive} />}
        {kept !== null && <Text type="supporting">{kept}</Text>}
        {AsyncResult.isFailure(setting) && !setting.waiting && (
          <Banner status="error" title={why(setting.cause)} />
        )}
        {folder && <SyncTroubles drive={drive} />}
      </div>
    </CollapsibleSection>
  );
}

/** How far the edits are, and the way to where they go. */
function SyncProgress({ drive }: { drive: Drive }) {
  const t = useWords();
  const state = useAtomValue(syncStateAtom);
  return (
    <>
      <Text role="status" type="supporting">
        {syncStatus(state, t)}
      </Text>
      <StudioLeavingLink href={drive.page} target="_blank">
        {t("drive.open")}
      </StudioLeavingLink>
    </>
  );
}

/** What keeps the drive from being up to date. */
function SyncTroubles({ drive }: { drive: Drive }) {
  const t = useWords();
  const state = useAtomValue(syncStateAtom);
  const notices = syncNotices(state, drive, t);
  return (
    <>
      {drive.isRenewed && isSignedOut(state) && <ConnectAgain drive={drive} />}
      {notices.slice(0, MaxNotices).map((notice) => (
        <Banner key={notice} status="warning" title={notice} />
      ))}
      {notices.length > MaxNotices && (
        <Text type="supporting">
          {t("drive.moreNotices", { count: notices.length - MaxNotices })}
        </Text>
      )}
    </>
  );
}
