import type { Device } from "@shikanime-studio/vfs/device";
import type { DriveFolder } from "../../lib/projects/place";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtomValue } from "@effect/atom-react";
import { DeviceRoot } from "@shikanime-studio/vfs/device";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { reachedAtom } from "../../lib/devices/device-atoms";
import { deviceDrive, kindOfDevice } from "../../lib/devices/device-drive";
import { FolderPicker } from "../drive/FolderPicker";
import { DeviceList } from "./DeviceList";
import { Reaching } from "./Reaching";

interface DevicePickerProps {
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** The devices, and then the folders of the one that is opened. */
export function DevicePicker(props: DevicePickerProps) {
  const t = useWords();
  const [device, setDevice] = useState<Device | null>(null);
  if (device) {
    return (
      <OpenedDevice {...props} device={device} onBack={() => setDevice(null)} />
    );
  }
  return (
    <Layout
      header={
        <DialogHeader
          title={t("add.device")}
          onOpenChange={(open) => (open ? null : props.onClose())}
        />
      }
      content={
        <LayoutContent>
          <DeviceList onOpen={setDevice} />
        </LayoutContent>
      }
    />
  );
}

function OpenedDevice({
  device: { id, name },
  onBack,
  onClose,
  onPick,
}: DevicePickerProps & {
  readonly device: Device;
  readonly onBack: () => void;
}) {
  const t = useWords();
  const count = AsyncResult.getOrElse(useAtomValue(reachedAtom(id)), () => 0);
  if (count === 0) {
    return <Reaching device={{ id, name }} onBack={onBack} onClose={onClose} />;
  }
  return (
    <FolderPicker
      above={{ name: t("devices.others"), open: onBack }}
      drive={deviceDrive(id, name)}
      onClose={onClose}
      onPick={onPick}
      title={t("add.device")}
      top={{ drive: DeviceRoot, kind: kindOfDevice(id), name }}
    />
  );
}
