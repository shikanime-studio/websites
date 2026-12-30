import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import {
  Cloud,
  FolderOpen,
  ImagePlus,
  MonitorSmartphone,
  Users,
} from "lucide-react";
import { useState } from "react";
import { usePhotoPicker } from "../../hooks/projects/usePhotoPicker";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { Needing } from "../attention/Needing";
import { DeviceBrowser } from "../devices/DeviceBrowser";
import { DriveBrowser } from "../drive/DriveBrowser";
import { SharedBrowser } from "../drive/SharedBrowser";

/**
 * The ways to get photos in a project: a folder, copies, the drive, another
 * device, or what others share.
 */
export function AddPhotos({
  onPick,
  isDisabled = false,
}: {
  readonly onPick: (picked: Picked) => void;
  readonly isDisabled?: boolean;
}) {
  const t = useWords();
  const isConnected = useAtomValue(isDriveConnectedAtom);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [isInShared, setIsInShared] = useState(false);
  const [isOnDevices, setIsOnDevices] = useState(false);
  const { pickFolder, pickPhotos, pickDrive } = usePhotoPicker(onPick);
  return (
    <div className="flex flex-wrap gap-2">
      <Needing of="folders">
        {(off) => (
          <Button
            {...off}
            icon={<FolderOpen className="h-4 w-4" />}
            isDisabled={isDisabled || off.isDisabled === true}
            label={t("add.folder")}
            onClick={() => void pickFolder()}
            size="sm"
            variant="secondary"
          />
        )}
      </Needing>
      <Button
        icon={<ImagePlus className="h-4 w-4" />}
        isDisabled={isDisabled}
        label={t("add.photos")}
        onClick={() => void pickPhotos()}
        size="sm"
        variant="secondary"
      />
      {isConnected && (
        <Button
          icon={<Cloud className="h-4 w-4" />}
          isDisabled={isDisabled}
          label={t("add.drive")}
          onClick={() => setIsBrowsing(true)}
          size="sm"
          variant="secondary"
        />
      )}
      <Button
        icon={<MonitorSmartphone className="h-4 w-4" />}
        isDisabled={isDisabled}
        label={t("add.device")}
        onClick={() => setIsOnDevices(true)}
        size="sm"
        variant="secondary"
      />
      <Button
        icon={<Users className="h-4 w-4" />}
        isDisabled={isDisabled}
        label={t("add.shared")}
        onClick={() => setIsInShared(true)}
        size="sm"
        variant="secondary"
      />
      <DeviceBrowser
        isOpen={isOnDevices}
        onClose={() => setIsOnDevices(false)}
        onPick={pickDrive}
      />
      <SharedBrowser
        isOpen={isInShared}
        onClose={() => setIsInShared(false)}
        onPick={pickDrive}
      />
      <DriveBrowser
        isOpen={isConnected && isBrowsing}
        onClose={() => setIsBrowsing(false)}
        onPick={pickDrive}
      />
    </div>
  );
}
