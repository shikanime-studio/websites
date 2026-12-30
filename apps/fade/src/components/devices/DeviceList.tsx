import type { Device } from "@shikanime-studio/vfs/device";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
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
  const user = useStudioUser();
  if (user === undefined) return <StudioLoading />;
  return user ? (
    <OpenDevices onOpen={onOpen} />
  ) : (
    <EmptyState
      actions={<SignInButton size="md" />}
      icon={<MonitorSmartphone className="h-12 w-12 opacity-30" />}
      title={t("devices.signIn")}
    />
  );
}

function OpenDevices({
  onOpen,
}: {
  readonly onOpen: (device: Device) => void;
}) {
  const t = useWords();
  const result = useAtomValue(devicesAtom);
  const again = useAtomRefresh(devicesAtom);
  if (AsyncResult.isFailure(result)) {
    return <DeviceProblem cause={result.cause} onAgain={again} />;
  }
  if (!AsyncResult.isSuccess(result)) return <StudioLoading />;
  if (result.value.length === 0) {
    return (
      <EmptyState
        description={t("devices.noneWhy")}
        icon={<MonitorSmartphone className="h-12 w-12 opacity-30" />}
        title={t("devices.none")}
      />
    );
  }
  return (
    <List>
      {result.value.map((device) => (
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
