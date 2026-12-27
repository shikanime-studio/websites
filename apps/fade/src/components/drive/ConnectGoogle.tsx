import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomMount } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { connectDriveAtom, googleReadyAtom } from "../../lib/drive/drive-atoms";

/** Google asks in a window of its own, which only a click can open. */
export function ConnectGoogle({
  label,
  onConnected,
}: {
  readonly label?: string;
  readonly onConnected?: () => void;
}) {
  const t = useWords();
  useAtomMount(googleReadyAtom);
  const [connecting, connect] = useAtom(connectDriveAtom, {
    mode: "promiseExit",
  });
  return (
    <>
      <Button
        isLoading={connecting.waiting}
        label={label ?? t("drive.connectAgain")}
        onClick={async () => {
          const exit = await connect("google");
          if (exit._tag === "Success") onConnected?.();
        }}
        size="sm"
        variant="secondary"
      />
      {!connecting.waiting && AsyncResult.isFailure(connecting) && (
        <Banner
          status="warning"
          title={t("drive.googleRefused")}
        />
      )}
    </>
  );
}
