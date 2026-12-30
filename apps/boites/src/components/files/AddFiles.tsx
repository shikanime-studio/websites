import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { addingAtom } from "../../lib/files/files-atoms";

/** Picks files to add to the open folder. */
export function AddFiles({
  onPick,
}: {
  onPick: (files: readonly File[]) => void;
}) {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  const isAdding = useAtomValue(addingAtom) !== null;
  return (
    <>
      <input
        aria-label={t("files.toAdd")}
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
        isLoading={isAdding}
        label={t("files.add")}
        onClick={() => inputRef.current?.click()}
        variant="primary"
      />
    </>
  );
}
