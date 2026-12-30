import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Cloud, FolderOpen, ImagePlus, Users } from "lucide-react";
import { useId, useState } from "react";
import { usePhotoPicker } from "../../hooks/projects/usePhotoPicker";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { canOpenFolders } from "../../lib/photos/fs";
import { Lacking } from "../compatibility/Lacking";
import { DriveBrowser } from "../drive/DriveBrowser";
import { SharedBrowser } from "../drive/SharedBrowser";

/**
 * The ways to get photos in a project: a folder, copies, the drive, or what
 * others share.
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
  const { pickFolder, pickPhotos, pickDrive } = usePhotoPicker(onPick);
  const noFolders = useId();
  const hasFolders = canOpenFolders();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        aria-describedby={hasFolders ? undefined : noFolders}
        icon={<FolderOpen className="h-4 w-4" />}
        isDisabled={isDisabled || !hasFolders}
        label={t("add.folder")}
        onClick={() => void pickFolder()}
        size="sm"
        variant="secondary"
      />
      {!hasFolders && (
        <Lacking feature="folders" id={noFolders} what={t("add.noFolders")} />
      )}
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
        icon={<Users className="h-4 w-4" />}
        isDisabled={isDisabled}
        label={t("add.shared")}
        onClick={() => setIsInShared(true)}
        size="sm"
        variant="secondary"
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
