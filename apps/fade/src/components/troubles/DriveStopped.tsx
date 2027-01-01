import { useAtomValue } from "@effect/atom-react";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { waitingAtom } from "../../lib/drive/drive-atoms";
import { driveProblem, stoppedBy } from "../../lib/drive/drive-message";
import { ConnectAgain } from "../drive/ConnectAgain";

/** Tells when exports no longer reach the drive. */
export function DriveStopped() {
  const t = useWords();
  const waiting = useAtomValue(waitingAtom);
  const stopped = stoppedBy(waiting);
  useTrouble(
    stopped
      ? {
          id: "drive",
          label: t("problem.drive"),
          spot: "export",
          what: t(driveProblem(stopped.problem, stopped.drive)),
          help: t("sync.waiting", { count: waiting.count }),
          ...(stopped.drive.isRenewed &&
            stopped.problem._tag === "Denied" && {
              actions: <ConnectAgain drive={stopped.drive} />,
            }),
        }
      : undefined,
  );
  return null;
}
