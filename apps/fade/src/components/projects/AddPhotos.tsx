import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Cloud, FolderOpen, ImagePlus, MonitorSmartphone } from "lucide-react";
import { useState } from "react";
import { usePhotoPicker } from "../../hooks/projects/usePhotoPicker";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { Needing } from "../attention/Needing";
import { DeviceBrowser } from "../devices/DeviceBrowser";
import { DriveBrowser } from "../drive/DriveBrowser";

interface AddPhotosProps {
  readonly onPick: (picked: Picked) => void;
  readonly isDisabled?: boolean;
}

type Browser = "devices" | "drive";

/**
 * The ways to get photos in a project: a folder, copies, the drive, or
 * another device.
 */
export function AddPhotos({ onPick, isDisabled = false }: AddPhotosProps) {
  const t = useWords();
  const isConnected = useAtomValue(isDriveConnectedAtom);
  const [open, setOpen] = useState<Browser | null>(null);
  const { pickFolder, pickPhotos, pickDrive } = usePhotoPicker(onPick);
  const keyOf = (label: string, icon: LucideIcon, onClick: () => void) => (
    <AddKey {...{ label, icon, onClick, isDisabled }} />
  );
  const browserOf = (browser: Browser) => ({
    isOpen: open === browser,
    onClose: () => setOpen(null),
    onPick: pickDrive,
  });
  return (
    <div className="flex flex-wrap gap-2">
      <Needing of="folders">
        {(off) => (
          <AddKey
            {...off}
            icon={FolderOpen}
            isDisabled={isDisabled || off.isDisabled === true}
            label={t("add.folder")}
            onClick={() => void pickFolder()}
          />
        )}
      </Needing>
      {keyOf(t("add.photos"), ImagePlus, () => void pickPhotos())}
      {isConnected && keyOf(t("add.drive"), Cloud, () => setOpen("drive"))}
      <Needing of="connection">
        {(off) => (
          <AddKey
            {...off}
            icon={MonitorSmartphone}
            isDisabled={isDisabled || off.isDisabled === true}
            label={t("add.device")}
            onClick={() => setOpen("devices")}
          />
        )}
      </Needing>
      <DeviceBrowser {...browserOf("devices")} />
      <DriveBrowser
        {...browserOf("drive")}
        isOpen={isConnected && open === "drive"}
      />
    </div>
  );
}

function AddKey({
  icon: Icon,
  ...key
}: Omit<ComponentProps<typeof Button>, "icon"> & { icon: LucideIcon }) {
  return (
    <Button
      {...key}
      icon={<Icon className="h-4 w-4" />}
      size="sm"
      variant="secondary"
    />
  );
}
