import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomMount } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { connectDriveAtom, googleReadyAtom } from "../lib/drive-atoms";

/** Google asks in a window of its own, which only a click can open. */
export function ConnectGoogle({
  label = "Connect again",
  onConnected,
}: {
  readonly label?: string;
  readonly onConnected?: () => void;
}) {
  useAtomMount(googleReadyAtom);
  const [connecting, connect] = useAtom(connectDriveAtom, {
    mode: "promiseExit",
  });
  return (
    <>
      <Button
        isLoading={connecting.waiting}
        label={label}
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
          title="Google Drive was not connected. Allow its window, and say yes to the files that Fade makes."
        />
      )}
    </>
  );
}
