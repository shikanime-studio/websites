import type { MessageKey } from "../../i18n/messages";
import type { Place } from "../../lib/projects/place";
import { Banner } from "@astryxdesign/core/Banner";
import { Link } from "@astryxdesign/core/Link";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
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
import { Drives } from "../../lib/drive/drives";
import { toolIcon } from "../../lib/icons";
import { isInDrive, isProject } from "../../lib/projects/place";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { CollapsibleSection } from "../CollapsibleSection";
import { ConnectGoogle } from "./ConnectGoogle";

/** Many notices say the same thing: something is wrong with the drive. */
const MaxNotices = 3;

const labelOf = ({ kept, isOwn }: Place): MessageKey => {
  if (isProject(kept)) return "drive.syncProject";
  return isOwn ? "drive.syncPhotos" : "drive.syncFolder";
};

/** Syncs the open photos with the drive, for who connected one. */
export function DriveSection() {
  const t = useWords();
  const connected = useAtomValue(connectedDriveAtom);
  const place = useAtomValue(openPlaceAtom);
  const folder = useAtomValue(driveFolderAtom);
  const state = useAtomValue(syncStateAtom);
  const waiting = useAtomValue(waitingAtom);
  const [setting, setSync] = useAtom(setSyncAtom);
  if (!connected || !place) return null;

  const isOn = folder !== null;
  const kind = folder?.kind ?? connected;
  const isThere = isInDrive(place.kept);
  const notices = isOn ? syncNotices(state, kind, t) : [];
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
            description={t("drive.syncHint", { drive: Drives[kind].name })}
            isLoading={setting.waiting}
            onChange={(value) => setSync(value)}
            value={isOn}
          />
        )}
        {isOn && (
          <>
            <Text role="status" type="supporting">
              {syncStatus(state, t)}
            </Text>
            <Link href={Drives[kind].page} isExternalLink>
              {t("drive.open")}
            </Link>
          </>
        )}
        {kept !== null && <Text type="supporting">{kept}</Text>}
        {AsyncResult.isFailure(setting) && !setting.waiting && (
          <Banner status="error" title={t("drive.noAnswer")} />
        )}
        {isOn && kind === "google" && isSignedOut(state) && <ConnectGoogle />}
        {notices.slice(0, MaxNotices).map((notice) => (
          <Banner key={notice} status="warning" title={notice} />
        ))}
        {notices.length > MaxNotices && (
          <Text type="supporting">
            {t("drive.moreNotices", { count: notices.length - MaxNotices })}
          </Text>
        )}
      </div>
    </CollapsibleSection>
  );
}
