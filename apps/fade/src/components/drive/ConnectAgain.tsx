import type { Drive } from "../../lib/drive/drives";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomMount } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  connectDriveAtom,
  prepareDriveAtom,
} from "../../lib/drive/drive-atoms";

/** For a drive whose access ended. */
export function ConnectAgain({
  drive,
  label,
  onConnected,
}: {
  readonly drive: Drive;
  readonly label?: string;
  readonly onConnected?: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  useAtomMount(prepareDriveAtom(drive));
  const [connecting, connect] = useAtom(connectDriveAtom, {
    mode: "promiseExit",
  });
  return (
    <>
      <Button
        isLoading={connecting.waiting}
        label={label ?? t("drive.connectAgain")}
        onClick={async () => {
          const exit = await connect(drive);
          if (exit._tag === "Success") onConnected?.();
        }}
        {...onlineOnly}
        size="sm"
        variant="secondary"
      />
      {!connecting.waiting && AsyncResult.isFailure(connecting) && (
        <Banner status="warning" title={t(drive.says.notConnected)} />
      )}
    </>
  );
}
