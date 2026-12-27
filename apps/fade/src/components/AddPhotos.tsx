import type { Picked } from "../lib/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Cloud, FolderOpen, ImagePlus } from "lucide-react";
import { useState } from "react";
import { usePhotoPicker } from "../hooks/usePhotoPicker";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { DriveBrowser } from "./DriveBrowser";

/** The ways to get photos in a project: a folder, copies, or the drive. */
export function AddPhotos({
  onPick,
  isDisabled = false,
}: {
  readonly onPick: (picked: Picked) => void;
  readonly isDisabled?: boolean;
}) {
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
          label="Choose a folder"
          onClick={() => void pickFolder()}
          size="sm"
          variant="secondary"
        />
      )}
      <Button
        icon={<ImagePlus className="h-4 w-4" />}
        isDisabled={isDisabled}
        label="Choose photos"
        onClick={() => void pickPhotos()}
        size="sm"
        variant="secondary"
      />
      {isConnected && (
        <Button
          icon={<Cloud className="h-4 w-4" />}
          isDisabled={isDisabled}
          label="Choose from drive"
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

/** Where photos that are not in a folder go, which matters to who picks them. */
export const CopiesNote =
  "From a folder, your photos stay where they are. Of single photos, Fade keeps copies in this browser.";
