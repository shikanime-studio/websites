import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { FolderPlus } from "lucide-react";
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
  const [made, open] = useWindowInAddress("new");
  const close = () => open(null);
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        label={t("files.newFolder")}
        onClick={() => open("folder")}
        variant="secondary"
      />
      <FilesWindow
        isOpen={made === "folder"}
        onClose={close}
        title={t("files.newFolder")}
      >
        <NameForm
          action={t("files.create")}
          onDone={close}
          onSave={(name) => reported(make({ folder, name }))}
        />
      </FilesWindow>
    </>
  );
}
