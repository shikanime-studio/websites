import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { useAtom, useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  connectDriveAtom,
  connectedDriveAtom,
  disconnectDriveAtom,
  googleReadyAtom,
} from "../../lib/drive/drive-atoms";
import { Drives, isOffered, OfferedDrives } from "../../lib/drive/drives";

/** Connecting uploads nothing: each folder is turned on by itself. */
export function DriveSettings() {
  const t = useWords();
  const connected = useAtomValue(connectedDriveAtom);
  const disconnect = useAtomSet(disconnectDriveAtom);

  if (!connected) return <ChooseDrive />;
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-secondary text-xs opacity-80">
        {OfferedDrives.length > 1
          ? t("drive.connectedNamed", { drive: Drives[connected].name })
          : t("drive.connected")}
      </p>
      <Button
        label={t("drive.disconnect")}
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
  const t = useWords();
  const [connecting, connect] = useAtom(connectDriveAtom);
  const isChoice = OfferedDrives.length > 1;
  return (
    <div className="flex flex-col gap-3">
      {isOffered("google") && <PrepareGoogle />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-secondary flex-1 basis-48 text-xs opacity-80">
          {t(isChoice ? "drive.whyAny" : "drive.why")}
        </p>
        <div className="flex flex-wrap gap-2">
          {OfferedDrives.map((kind) => (
            <Button
              key={kind}
              isDisabled={connecting.waiting}
              label={
                isChoice
                  ? t("drive.connectNamed", { drive: Drives[kind].name })
                  : t("drive.connect")
              }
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
  const t = useWords();
  const { _tag } = Cause.squash(cause) as { readonly _tag?: string };
  if (_tag === "GoogleRefused") {
    return (
      <Banner
        status="warning"
        title={t("drive.googleRefused")}
      />
    );
  }
  return (
    <Banner
      description={
        <Link href={Drives.studio.page} isExternalLink>
          {t("drive.signIn")}
        </Link>
      }
      status="warning"
      title={t("drive.connectFailed")}
    />
  );
}
