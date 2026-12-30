import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { FolderPlus } from "lucide-react";
import { useState } from "react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { makeFolderAtom } from "../../lib/files/files-atoms";
import { FilesWindow } from "./FilesWindow";
import { NameForm } from "./NameForm";

/** Asks for a name in a window, and makes a folder in the open one. */
export function NewFolder({ folder }: { folder: string | undefined }) {
  const t = useWords();
  const make = useAtomSet(makeFolderAtom, { mode: "promiseExit" });
  const reported = useReported();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        label={t("files.newFolder")}
        onClick={() => setIsOpen(true)}
        variant="secondary"
      />
      <FilesWindow isOpen={isOpen} onClose={close} title={t("files.newFolder")}>
        <NameForm
          action={t("files.create")}
          onDone={close}
          onSave={(name) => reported(make({ folder, name }))}
        />
      </FilesWindow>
    </>
  );
}
