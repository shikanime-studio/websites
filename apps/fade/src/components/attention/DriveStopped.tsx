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
  const drive = useAtomValue(driveFolderAtom)?.drive ?? connected;
  const waiting = useAtomValue(waitingAtom);
  const problem = stoppedBy(useAtomValue(syncStateAtom), waiting);
  useAttention(
    drive && problem
      ? {
          id: "drive",
          what: t(driveProblem(problem, drive)),
          ...(waiting.count > 0 && {
            help: t("sync.waiting", { count: waiting.count }),
          }),
          ...(drive.isRenewed &&
            problem._tag === "Denied" && {
              actions: <ConnectAgain drive={drive} />,
            }),
        }
      : undefined,
  );
  return null;
}
