import type { Device } from "@shikanime-studio/vfs/device";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { SignedIn } from "@shikanime-studio/foundation/auth/client";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { ChevronRight, MonitorSmartphone } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { devicesAtom } from "../../lib/devices/device-atoms";
import { DeviceProblem } from "./DeviceProblem";

/** The other devices that are open now, for who is signed in. */
export function DeviceList({
  onOpen,
}: {
  readonly onOpen: (device: Device) => void;
}) {
  const t = useWords();
  return (
    <SignedIn
      icon={<MonitorSmartphone className="h-12 w-12 opacity-30" />}
      why={t("devices.signIn")}
    >
      {() => <OpenDevices onOpen={onOpen} />}
    </SignedIn>
  );
}

function OpenDevices({
  onOpen,
}: {
  readonly onOpen: (device: Device) => void;
}) {
  return (
    <Loaded
      atom={devicesAtom}
      failed={({ cause, again }) => (
        <DeviceProblem cause={cause} onAgain={again} />
      )}
    >
      {(devices) =>
        devices.length === 0 ? (
          <NoDevices />
        ) : (
          <Devices devices={devices} onOpen={onOpen} />
        )
      }
    </Loaded>
  );
}

function NoDevices() {
  const t = useWords();
  return (
    <EmptyState
      description={t("devices.noneWhy")}
      icon={<MonitorSmartphone className="h-12 w-12 opacity-30" />}
      title={t("devices.none")}
    />
  );
}

function Devices({
  devices,
  onOpen,
}: {
  readonly devices: readonly Device[];
  readonly onOpen: (device: Device) => void;
}) {
  return (
    <List>
      {devices.map((device) => (
        <ListItem
          key={device.id}
          label={device.name}
          startContent={<MonitorSmartphone className="h-4 w-4" />}
          endContent={<ChevronRight className="h-4 w-4" />}
          onClick={() => onOpen(device)}
        />
      ))}
    </List>
  );
}
