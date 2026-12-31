import { useAtomValue } from "@effect/atom-react";
import { useExportedSize } from "../../hooks/export/useExportedSize";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasDestinationAtom } from "../../lib/drive/shared-atoms";
import { Needing } from "../attention/Needing";
import { DriveStatus } from "./DriveStatus";
import { ExportStatus } from "./ExportStatus";
import { KeptRelease } from "./KeptRelease";
import { SaveHere } from "./SaveHere";
import { SaveToDrive } from "./SaveToDrive";
import { SendBack } from "./SendBack";
import { SendLink } from "./SendLink";

/** Where the files go, and what came of it. */
export function SaveAndSend() {
  const t = useWords();
  const hasSize = Boolean(useExportedSize());
  const hasDestination = useAtomValue(hasDestinationAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  return (
    <>
      <Needing of="edits">
        {({ isDisabled, "aria-describedby": describedBy }) => {
          const save = { describedBy, isReady: !isDisabled && hasSize };
          return (
            <>
              {hasDestination && <SendBack {...save} />}
              <SaveHere
                {...save}
                variant={hasDestination ? "secondary" : "primary"}
              />
              {isDriveConnected && <SaveToDrive {...save} />}
              <SendLink {...save} />
            </>
          );
        }}
      </Needing>
      <div role="status" aria-label={t("releases")}>
        <KeptRelease />
      </div>
      <div role="status" aria-label={t("export.result")}>
        <ExportStatus />
      </div>
      {isDriveConnected && (
        <div role="status" aria-label={t("export.driveResult")}>
          <DriveStatus />
        </div>
      )}
    </>
  );
}
