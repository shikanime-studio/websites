import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { exportToDriveAtom } from "../../lib/drive/drive-atoms";
import {
  exportProgressAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";

/** Saves the photos in the folder of the drive that they are from. */
export function SaveToDrive({
  describedBy,
  isReady,
}: {
  describedBy: string | undefined;
  isReady: boolean;
}) {
  const t = useWords();
  const options = useAtomValue(usedOptionsAtom);
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const [sent, send] = useAtom(exportToDriveAtom);
  return (
    <Button
      aria-describedby={describedBy}
      variant="secondary"
      label={t("export.drive")}
      isLoading={sent.waiting}
      isDisabled={!isReady || (isBusy && !sent.waiting)}
      onClick={() => send(options)}
    />
  );
}
