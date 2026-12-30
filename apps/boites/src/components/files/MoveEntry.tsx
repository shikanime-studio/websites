import type { FolderEntry } from "@shikanime-studio/vfs";
import type { Shown } from "../../lib/files/folder";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { isOnlyHere } from "../../lib/files/addresses";
import { folderAtom, moveAtom } from "../../lib/files/files-atoms";
import { FolderPicker } from "./FolderPicker";

/** Puts a file or folder in another folder. It starts where it is now. */
export function MoveEntry({
  entry: { id, name },
  from,
  onDone,
}: {
  entry: Shown;
  /** The folders on the way to the one it is in, and that one. */
  from: readonly FolderEntry[];
  onDone: () => void;
}) {
  const t = useWords();
  const toast = useToast();
  const move = useAtomSet(moveAtom, { mode: "promiseExit" });
  const reported = useReported();
  const [way, setWay] = useState(from);
  const path = way.map((folder) => folder.id).join("/");
  const inside = useAtomValue(folderAtom(path));
  const target = way.at(-1);
  const save = async () => {
    if (!(await reported(move({ id, folder: target?.id, name })))) return;
    const folder = target?.name ?? t("files.top");
    toast({ body: t("files.moved", { name, folder }) });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <h2 className="truncate text-sm font-medium">
        {target?.name ?? t("files.top")}
      </h2>
      {isSuccess(inside) ? (
        <FolderPicker
          // A folder can't go into itself, or into what only waits here.
          folders={inside.value.entries
            .filter((entry) => entry.kind === "folder")
            .filter((folder) => folder.id !== id && !isOnlyHere(folder))}
          onGo={setWay}
          way={way}
        />
      ) : (
        <StudioContentLoading label={t("files.opening")} />
      )}
      <Button
        clickAction={save}
        isDisabled={!isSuccess(inside) || target?.id === from.at(-1)?.id}
        label={t("files.moveHere")}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
