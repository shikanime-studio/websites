import type { SharedFolder } from "../../lib/sharing/files-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { addFilesAtom, addingAtom } from "../../lib/sharing/files-atoms";

/** Picks files for the open folder of a shared project. */
export function AddSharedFiles({
  isDisabled,
  where,
}: {
  readonly isDisabled: boolean;
  readonly where: SharedFolder;
}) {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  const add = useAtomSet(addFilesAtom, { mode: "promiseExit" });
  const adding = useAtomValue(addingAtom);
  const { change } = useChange();
  return (
    <>
      <input
        aria-label={t("sharing.filesToAdd")}
        className="hidden"
        multiple
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // So that the same file can be chosen again.
          event.target.value = "";
          if (files.length === 0) return;
          void change(() => add({ ...where, files }), {
            Denied: "shared.noFolder",
            Full: "sharing.full",
            StudioFull: "sync.StudioFull",
            Unavailable: "shared.silent",
          });
        }}
        ref={inputRef}
        type="file"
      />
      <Button
        icon={<Upload className="size-4" />}
        isDisabled={isDisabled || adding !== null}
        label={
          adding
            ? t("sharing.adding", {
                number: adding.done + 1,
                total: adding.total,
              })
            : t("sharing.addFiles")
        }
        onClick={() => inputRef.current?.click()}
        variant="secondary"
      />
    </>
  );
}
