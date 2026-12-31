import { useAtomValue } from "@effect/atom-react";
import { StudioFilePicker } from "@shikanime-studio/design";
import { Upload } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { addingAtom } from "../../lib/files/files-atoms";

/** Picks files to add to the open folder. */
export function AddFiles({
  onPick,
}: {
  onPick: (files: readonly File[]) => void;
}) {
  const t = useWords();
  return (
    <StudioFilePicker
      fieldLabel={t("files.toAdd")}
      icon={<Upload className="size-4" />}
      isLoading={useAtomValue(addingAtom) !== null}
      label={t("files.add")}
      onPick={onPick}
      variant="primary"
    />
  );
}
