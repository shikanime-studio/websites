import { useExportedSize } from "../../hooks/export/useExportedSize";
import { useWords } from "../../i18n/messages";
import { Needing } from "../attention/Needing";
import { SendToSortie } from "../sortie/SendToSortie";
import { SendWithLink } from "../transfert/SendWithLink";
import { DriveStatus } from "./DriveStatus";
import { ExportStatus } from "./ExportStatus";
import { ExportTo } from "./ExportTo";
import { SaveHere } from "./SaveHere";
import { SaveToDrive } from "./SaveToDrive";

/** Where the files go, and what came of it. */
export function SaveAndSend() {
  const t = useWords();
  const hasSize = Boolean(useExportedSize());
  return (
    <>
      <Needing of="edits">
        {({ isDisabled, "aria-describedby": describedBy }) => {
          const save = { describedBy, isReady: !isDisabled && hasSize };
          return (
            <ExportTo>
              <SaveHere {...save} />
              <SaveToDrive {...save} />
              <Needing of="connection">
                {(off) => (
                  <div className="flex w-full flex-col items-stretch gap-2">
                    <SendWithLink {...save} off={off} />
                    <SendToSortie {...save} off={off} />
                  </div>
                )}
              </Needing>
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
