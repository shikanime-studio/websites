import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cloud } from "lucide-react";
import {
  exportDriveAtom,
  exportToDriveAtom,
} from "../../lib/drive/drive-atoms";
import {
  exportProgressAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";

/** Saves the photos in a drive: beside them, or in a folder for exports. */
export function SaveToDrive({
  describedBy,
  isReady,
}: {
  describedBy: string | undefined;
  isReady: boolean;
}) {
  const drive = useAtomValue(exportDriveAtom);
  const options = useAtomValue(usedOptionsAtom);
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const [sent, send] = useAtom(exportToDriveAtom);
  if (!drive) return null;
  return (
    <Button
      aria-describedby={describedBy}
      variant="secondary"
      icon={<Cloud aria-hidden className="h-4 w-4" />}
      label={drive.name}
      isLoading={sent.waiting}
      isDisabled={!isReady || (isBusy && !sent.waiting)}
      onClick={() => send(options)}
    />
  );
}
