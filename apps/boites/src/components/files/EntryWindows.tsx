import type { FolderEntry } from "@shikanime-studio/vfs";
import type { Doing } from "../../lib/files/doing";
import { useWords } from "../../i18n/messages";
import { DiscardEntry } from "./DiscardEntry";
import { FilesWindow } from "./FilesWindow";
import { MoveEntry } from "./MoveEntry";
import { RenameEntry } from "./RenameEntry";

/** The window for what is being done with a file or folder, while it is. */
export function EntryWindows({
  doing,
  path,
  onDone,
}: {
  doing: Doing | null;
  /** The folders on the way to the open one, and that one. */
  path: readonly FolderEntry[];
  onDone: () => void;
}) {
  const t = useWords();
  const entryOf = (what: Doing["what"]) =>
    doing?.what === what ? doing.entry : null;
  const renamed = entryOf("rename");
  const moved = entryOf("move");
  return (
    <>
      <FilesWindow
        isOpen={renamed !== null}
        onClose={onDone}
        title={t("files.renameTitle", { name: renamed?.name ?? "" })}
      >
        {renamed && (
          <RenameEntry
            entry={renamed}
            folder={path.at(-1)?.id}
            onDone={onDone}
          />
        )}
      </FilesWindow>
      <FilesWindow
        isOpen={moved !== null}
        onClose={onDone}
        title={t("files.moveTitle", { name: moved?.name ?? "" })}
      >
        {moved && <MoveEntry entry={moved} from={path} onDone={onDone} />}
      </FilesWindow>
      <DiscardEntry entry={entryOf("discard")} onDone={onDone} />
    </>
  );
}
