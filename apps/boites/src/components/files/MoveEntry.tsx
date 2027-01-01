import type { FolderEntry } from "@shikanime-studio/vfs";
import type { Shown } from "../../lib/files/folder";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { isOnlyHere } from "../../lib/files/addresses";
import { folderAtom, moveAtom } from "../../lib/files/files-atoms";
import { FolderPicker } from "./FolderPicker";

interface MoveEntryProps {
  entry: Shown;
  /** The folders on the way to the one it is in, and that one. */
  from: readonly FolderEntry[];
  onDone: () => void;
}

/** Puts it in another folder, and says where it went. */
function useMove({ entry: { id, name }, onDone }: MoveEntryProps) {
  const t = useWords();
  const toast = useToast();
  const move = useAtomSet(moveAtom, { mode: "promiseExit" });
  const reported = useReported();
  return async (target: FolderEntry | undefined) => {
    if (!(await reported(move({ id, folder: target?.id, name })))) return;
    const folder = target?.name ?? t("files.top");
    toast({ body: t("files.moved", { name, folder }) });
    onDone();
  };
}

/** Puts a file or folder in another folder. It starts where it is now. */
export function MoveEntry(props: MoveEntryProps) {
  const { entry, from } = props;
  const t = useWords();
  const moveTo = useMove(props);
  const [way, setWay] = useState(from);
  const path = way.map((folder) => folder.id).join("/");
  const inside = useAtomValue(folderAtom(path));
  const target = way.at(-1);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="truncate text-sm font-medium">
        {target?.name ?? t("files.top")}
      </h2>
      <Loaded
        atom={folderAtom(path)}
        failed={(unread) => <NotLoaded {...unread} own={wordsFor(t)} />}
        waiting={<StudioContentLoading label={t("files.opening")} />}
      >
        {({ entries }) => (
          <FolderPicker
            // A folder can't go into itself, or into what only waits here.
            folders={entries
              .filter((inside) => inside.kind === "folder")
              .filter(
                (folder) => folder.id !== entry.id && !isOnlyHere(folder),
              )}
            onGo={setWay}
            way={way}
          />
        )}
      </Loaded>
      <Button
        clickAction={() => moveTo(target)}
        isDisabled={!isSuccess(inside) || target?.id === from.at(-1)?.id}
        label={t("files.moveHere")}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
