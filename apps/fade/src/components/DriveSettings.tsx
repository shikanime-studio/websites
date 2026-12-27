import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { useAtom, useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  connectDriveAtom,
  connectedDriveAtom,
  disconnectDriveAtom,
  googleReadyAtom,
} from "../lib/drive-atoms";
import { Drives, isOffered, OfferedDrives } from "../lib/drives";

/** Connecting uploads nothing: each folder is turned on by itself. */
export function DriveSettings() {
  const connected = useAtomValue(connectedDriveAtom);
  const disconnect = useAtomSet(disconnectDriveAtom);

  if (!connected) return <ChooseDrive />;
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-secondary text-xs opacity-80">
        {`${OfferedDrives.length > 1 ? Drives[connected].name : "Your drive"} is connected. Under Drive in the Library, sync a folder or open one from the drive.`}
      </p>
      <Button
        label="Disconnect drive"
        onClick={() => disconnect()}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}

/** So that its window opens at the click. */
function PrepareGoogle() {
  useAtomMount(googleReadyAtom);
  return null;
}

function ChooseDrive() {
  const [connecting, connect] = useAtom(connectDriveAtom);
  const isChoice = OfferedDrives.length > 1;
  return (
    <div className="flex flex-col gap-3">
      {isOffered("google") && <PrepareGoogle />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-secondary flex-1 basis-48 text-xs opacity-80">
          {isChoice
            ? "Keep photos and edits in a drive, to go on with them on another device. In Google Drive, Fade sees only the files it puts there."
            : "Keep photos and edits in your Transfert drive, to go on with them on another device."}
        </p>
        <div className="flex flex-wrap gap-2">
          {OfferedDrives.map((kind) => (
            <Button
              key={kind}
              isDisabled={connecting.waiting}
              label={isChoice ? `Connect ${Drives[kind].name}` : "Connect drive"}
              onClick={() => connect(kind)}
              size="sm"
              variant="secondary"
            />
          ))}
        </div>
      </div>
      {!connecting.waiting && AsyncResult.isFailure(connecting) && (
        <ConnectFailed cause={connecting.cause} />
      )}
    </div>
  );
}

function ConnectFailed({ cause }: { cause: Cause.Cause<unknown> }) {
  const { _tag } = Cause.squash(cause) as { readonly _tag?: string };
  if (_tag === "GoogleRefused") {
    return (
      <Banner
        status="warning"
        title="Google Drive was not connected. Allow its window, and say yes to the files that Fade makes."
      />
    );
  }
  return (
    <Banner
      description={
        <Link href={Drives.studio.page} isExternalLink>
          Open Transfert to sign in
        </Link>
      }
      status="warning"
      title="Fade could not open a drive. You may be signed out of Transfert, or have no drive."
    />
  );
}
