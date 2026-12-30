import { useIsOnline } from "@shikanime-studio/design";
import { useWaiting } from "@shikanime-studio/foundation/outbox-atoms";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import { useWords } from "../../i18n/messages";
import { driveOutbox } from "../../lib/drive/drive-outbox";
import { useDrivePlace } from "../../lib/drive/drive-place";

/**
 * What of this drive is only on this device, in any of its folders. Not while
 * it is on its way, which each file says of itself.
 */
export function WaitingHere() {
  const t = useWords();
  const { project } = useDrivePlace();
  const isOnline = useIsOnline();
  const here = useWaiting(driveOutbox).find(
    ({ change }) => change.project === project,
  );
  if (!here || (isOnline && here.change.problem === null)) return null;
  const { name, count } = here.change;
  return (
    <section
      aria-label={t("drive.waiting")}
      className="border-border flex flex-col gap-2 border p-3"
    >
      <span className="truncate text-sm">
        {t("drive.waitingItems", { name, count })}
      </span>
      <WaitingNote
        isAbout={(change) => change.project === project}
        outbox={driveOutbox}
      />
    </section>
  );
}
