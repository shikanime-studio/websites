import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { useAtom } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { TRANSFERT_SITE } from "../lib/config";
import { connectDriveAtom, isDriveConnectedAtom } from "../lib/drive-atoms";

/** Connecting uploads nothing: each folder is turned on by itself. */
export function DriveSettings() {
  const [isConnected, setIsConnected] = useAtom(isDriveConnectedAtom);
  const [connecting, connect] = useAtom(connectDriveAtom);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <p className="text-secondary text-xs opacity-80">
          {isConnected
            ? "Your drive is connected. Under Drive in the Library, sync a folder or open one from the drive."
            : "Keep photos and edits in your Transfert drive, to go on with them on another device."}
        </p>
        <Button
          isLoading={connecting.waiting}
          label={isConnected ? "Disconnect drive" : "Connect drive"}
          onClick={() => (isConnected ? setIsConnected(false) : connect())}
          size="sm"
          variant="secondary"
        />
      </div>
      {!isConnected &&
        !connecting.waiting &&
        AsyncResult.isFailure(connecting) && (
          <Banner
            description={
              <Link href={`${TRANSFERT_SITE}/drive`} isExternalLink>
                Open Transfert to sign in
              </Link>
            }
            status="warning"
            title="Fade could not open a drive. You may be signed out of Transfert, or have no drive."
          />
        )}
    </div>
  );
}
