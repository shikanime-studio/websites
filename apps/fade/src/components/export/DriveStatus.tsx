import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  exportDriveAtom,
  exportToDriveAtom,
} from "../../lib/drive/drive-atoms";
import { ConnectAgain } from "../drive/ConnectAgain";
import { NotConnected } from "../drive/NotConnected";
import { ExportedText } from "./ExportedText";
import { ExportingStatus } from "./ExportingStatus";

/** What became of the photos that were saved to the drive. */
export function DriveStatus() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(exportToDriveAtom);
  const drive = useAtomValue(exportDriveAtom);
  if (result.waiting) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <ExportedText
          exported={value}
          words={value.isWaiting ? "export.keptDrive" : "export.savedDrive"}
        />
      ),
    onFailure: ({ cause }) => {
      const error = Cause.squash(cause);
      if (drive && Predicate.isTagged(error, "ConnectFailed")) {
        return <NotConnected drive={drive} />;
      }
      if (!drive || !Predicate.isTagged(error, "Denied")) {
        return <Text>{why(cause)}</Text>;
      }
      return (
        <>
          <Text>{t(drive.says.signedOut)}</Text>
          {drive.isRenewed && <ConnectAgain drive={drive} />}
        </>
      );
    },
  });
}
