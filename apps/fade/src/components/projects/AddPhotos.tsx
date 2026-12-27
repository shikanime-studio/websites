import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Cloud, FolderOpen, ImagePlus } from "lucide-react";
import { useState } from "react";
import { usePhotoPicker } from "../../hooks/projects/usePhotoPicker";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { DriveBrowser } from "../drive/DriveBrowser";

/** The ways to get photos in a project: a folder, copies, or the drive. */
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
  const { pickFolder, pickPhotos, pickDrive, canOpenFolders } =
    usePhotoPicker(onPick);
  return (
    <div className="flex flex-wrap gap-2">
      {canOpenFolders && (
        <Button
          icon={<FolderOpen className="h-4 w-4" />}
          isDisabled={isDisabled}
          label={t("add.folder")}
          onClick={() => void pickFolder()}
          size="sm"
          variant="secondary"
        />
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
      <DriveBrowser
        isOpen={isConnected && isBrowsing}
        onClose={() => setIsBrowsing(false)}
        onPick={pickDrive}
      />
    </div>
  );
}
