import type { ShownFile } from "../../lib/drive/drive-atoms";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { isOnlyHere } from "../../lib/drive/addresses";

/** Whether a file is on this device, alone or besides the drive. */
export function FileState({
  file,
  isHeld,
}: {
  file: ShownFile;
  isHeld: boolean;
}) {
  const t = useWords();
  const words = useStudioWords();
  const isWaiting = isOnlyHere(file);
  if (!isWaiting && !isHeld) return null;
  return (
    <span className="text-secondary flex items-center gap-1.5 px-2 pb-2 text-xs">
      <span
        aria-hidden
        className={isWaiting ? "studio-led studio-led--off" : "studio-led"}
      />
      {isWaiting ? words.changesWaiting : t("drive.kept")}
    </span>
  );
}
