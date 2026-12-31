import { useAtomValue } from "@effect/atom-react";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWords } from "../../i18n/messages";
import {
  connectedDriveAtom,
  driveFolderAtom,
  syncStateAtom,
  waitingAtom,
} from "../../lib/drive/drive-atoms";
import { driveProblem, stoppedBy } from "../../lib/drive/drive-message";
import { ConnectAgain } from "../drive/ConnectAgain";

/** Tells when edits and exports no longer reach the drive. */
export function DriveStopped() {
  const t = useWords();
  const connected = useAtomValue(connectedDriveAtom);
  const syncs = useAtomValue(driveFolderAtom)?.drive ?? connected;
  const waiting = useAtomValue(waitingAtom);
  const stopped = stoppedBy(useAtomValue(syncStateAtom), syncs, waiting);
  useAttention(
    stopped
      ? {
          id: "drive",
          what: t(driveProblem(stopped.problem, stopped.drive)),
          ...(waiting.count > 0 && {
            help: t("sync.waiting", { count: waiting.count }),
          }),
          ...(stopped.drive.isRenewed &&
            stopped.problem._tag === "Denied" && {
              actions: <ConnectAgain drive={stopped.drive} />,
            }),
        }
      : undefined,
  );
  return null;
}
