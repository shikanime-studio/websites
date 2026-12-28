import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** Picks files to add to the open folder. */
export function AddFiles({
  onPick,
}: {
  onPick: (files: readonly File[]) => void;
}) {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  const { atoms, canAdd } = useDrivePlace();
  const isAdding = useAtomValue(atoms.adding) !== null;
  return (
    <>
      <input
        aria-label={t("drive.toAdd")}
        disabled={!canAdd}
        className="hidden"
        multiple
        onChange={(event) => {
          onPick([...(event.target.files ?? [])]);
          // So that the same file can be chosen again.
          event.target.value = "";
        }}
        ref={inputRef}
        type="file"
      />
      <Button
        icon={<Upload className="size-4" />}
        isDisabled={!canAdd}
        isLoading={isAdding}
        label={t("drive.add")}
        onClick={() => inputRef.current?.click()}
        variant="primary"
      />
    </>
  );
}
