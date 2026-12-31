import { useAtomValue } from "@effect/atom-react";
import { useExportedSize } from "../../hooks/export/useExportedSize";
import { useWords } from "../../i18n/messages";
import { hasDestinationAtom } from "../../lib/drive/shared-atoms";
import { Needing } from "../attention/Needing";
import { DriveStatus } from "./DriveStatus";
import { ExportStatus } from "./ExportStatus";
import { ExportTo } from "./ExportTo";
import { SaveHere } from "./SaveHere";
import { SaveToDrive } from "./SaveToDrive";
import { SendBack } from "./SendBack";
import { SendLink } from "./SendLink";

/** Where the files go, and what came of it. */
export function SaveAndSend() {
  const t = useWords();
  const hasSize = Boolean(useExportedSize());
  const hasDestination = useAtomValue(hasDestinationAtom);
  return (
    <>
      <Needing of="edits">
        {({ isDisabled, "aria-describedby": describedBy }) => {
          const save = { describedBy, isReady: !isDisabled && hasSize };
          return (
            <ExportTo>
              {hasDestination && <SendBack {...save} />}
              <SaveHere
                {...save}
                variant={hasDestination ? "secondary" : "primary"}
              />
              <SaveToDrive {...save} />
              <SendLink {...save} />
            </ExportTo>
          );
        }}
      </Needing>
      <div role="status" aria-label={t("export.result")}>
        <ExportStatus />
      </div>
      <div role="status" aria-label={t("export.driveResult")}>
        <DriveStatus />
      </div>
    </>
  );
}
