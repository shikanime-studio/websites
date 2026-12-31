import type { Device } from "@shikanime-studio/vfs/device";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { reachedAtom } from "../../lib/devices/device-atoms";
import { FolderPath } from "../drive/FolderPath";
import { DeviceProblem } from "./DeviceProblem";

/** How far it got. Once it is there, something else is on screen. */
function HowFar({ device: { id, name } }: { readonly device: Device }) {
  const t = useWords();
  const reached = useAtomValue(reachedAtom(id));
  const again = useAtomRefresh(reachedAtom(id));
  if (reached.waiting || AsyncResult.isInitial(reached)) {
    return (
      <>
        <StudioLoading />
        <Text type="supporting">{t("devices.connecting", { name })}</Text>
      </>
    );
  }
  if (AsyncResult.isFailure(reached)) {
    return (
      <DeviceProblem
        cause={reached.cause}
        onAgain={again}
        title={t("devices.notConnected", { name })}
      />
    );
  }
  return (
    <Banner
      status="info"
      title={t("devices.nothing", { name })}
      endContent={
        <Button
          label={t("fade.tryAgain")}
          onClick={again}
          size="sm"
          variant="secondary"
        />
      }
    />
  );
}

/** On the way to a device, or why it does not get there. */
export function Reaching({
  device,
  onBack,
  onClose,
}: {
  readonly device: Device;
  readonly onBack: () => void;
  readonly onClose: () => void;
}) {
  const t = useWords();
  return (
    <Layout
      header={
        <DialogHeader
          title={t("add.device")}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
            <FolderPath
              above={{ name: t("devices.others"), open: onBack }}
              onPath={() => {}}
              path={[{ drive: "", kind: "", name: device.name }]}
            />
            <HowFar device={device} />
          </div>
        </LayoutContent>
      }
    />
  );
}
