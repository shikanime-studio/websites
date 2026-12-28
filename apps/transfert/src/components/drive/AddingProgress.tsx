import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** How far the files are that are being added. */
export function AddingProgress() {
  const t = useWords();
  const { atoms } = useDrivePlace();
  const adding = useAtomValue(atoms.adding);
  if (!adding) return null;
  const { name, done, total } = adding;
  return (
    <ProgressBar
      formatValueLabel={() => t("drive.progress", { done: done + 1, total })}
      hasValueLabel
      label={t("drive.adding", { name })}
      max={total}
      value={done}
    />
  );
}
