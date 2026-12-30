import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { addingAtom } from "../../lib/files/files-atoms";

/** How far the files are that are being added. */
export function AddingProgress() {
  const t = useWords();
  const adding = useAtomValue(addingAtom);
  if (!adding) return null;
  const { name, done, total } = adding;
  return (
    <ProgressBar
      formatValueLabel={() => t("files.progress", { done: done + 1, total })}
      hasValueLabel
      label={t("files.adding", { name })}
      max={total}
      value={done}
    />
  );
}
