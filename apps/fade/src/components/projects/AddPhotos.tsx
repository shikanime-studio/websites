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
  const browserOf = (browser: Browser) => ({
    isOpen: open === browser,
    onClose: () => setOpen(null),
    onPick: pickDrive,
  });
  return (
    <div className="flex flex-wrap gap-2">
      <NeedingKey
        of="folders"
        icon={FolderOpen}
        isDisabled={isDisabled}
        label={t("add.folder")}
        onClick={() => void pickFolder()}
      />
      <NeedingKey
        of="copies"
        icon={ImagePlus}
        isDisabled={isDisabled}
        label={t("add.photos")}
        onClick={() => void pickPhotos()}
      />
      {isConnected && (
        <AddKey
          icon={Cloud}
          isDisabled={isDisabled}
          label={t("add.drive")}
          onClick={() => setOpen("drive")}
        />
      )}
      <NeedingKey
        of="connection"
        icon={MonitorSmartphone}
        isDisabled={isDisabled}
        label={t("add.device")}
        onClick={() => setOpen("devices")}
      />
      <DeviceBrowser {...browserOf("devices")} />
      <DriveBrowser
        {...browserOf("drive")}
        isOpen={isConnected && open === "drive"}
      />
    </div>
  );
}

type AddKeyProps = Omit<ComponentProps<typeof Button>, "icon"> & {
  icon: LucideIcon;
};

/** One that is greyed while what it needs is not there. */
function NeedingKey({
  of,
  isDisabled = false,
  ...key
}: AddKeyProps & Pick<ComponentProps<typeof Needing>, "of">) {
  return (
    <Needing of={of}>
      {(off) => (
        <AddKey
          {...key}
          {...off}
          isDisabled={isDisabled || off.isDisabled === true}
        />
      )}
    </Needing>
  );
}

function AddKey({ icon: Icon, ...key }: AddKeyProps) {
  return (
    <Button
      {...key}
      icon={<Icon className="h-4 w-4" />}
      size="sm"
      variant="secondary"
    />
  );
}
