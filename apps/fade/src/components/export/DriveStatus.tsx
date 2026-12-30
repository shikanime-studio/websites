import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  connectedDriveAtom,
  driveFolderAtom,
  exportToDriveAtom,
} from "../../lib/drive/drive-atoms";
import { ConnectAgain } from "../drive/ConnectAgain";
import { ExportedText } from "./ExportedText";
import { ExportingStatus } from "./ExportingStatus";

/** What became of the photos that were saved to the drive. */
export function DriveStatus() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(exportToDriveAtom);
  const connected = useAtomValue(connectedDriveAtom);
  const drive = useAtomValue(driveFolderAtom)?.drive ?? connected;
  if (result.waiting) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <ExportedText
          exported={value}
          one={value.isWaiting ? "export.keptDrive" : "export.savedDrive"}
          many={
            value.isWaiting ? "export.keptDriveMany" : "export.savedDriveMany"
          }
        />
      ),
    onFailure: ({ cause }) =>
      drive && Predicate.isTagged(Cause.squash(cause), "Denied") ? (
        <>
          <Text>{t(drive.says.signedOut)}</Text>
          {drive.isRenewed && <ConnectAgain drive={drive} />}
        </>
      ) : (
        <Text>{why(cause)}</Text>
      ),
  });
}
