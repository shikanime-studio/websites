import type { Shown } from "../../lib/files/folder";
import { useAtomSet } from "@effect/atom-react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { moveAtom } from "../../lib/files/files-atoms";
import { NameForm } from "./NameForm";

/** Gives a file or folder another name, where it is. */
export function RenameEntry({
  entry: { id, name },
  folder,
  onDone,
}: {
  entry: Shown;
  /** The folder it is in, or nothing for the top. */
  folder: string | undefined;
  onDone: () => void;
}) {
  const t = useWords();
  const move = useAtomSet(moveAtom, { mode: "promiseExit" });
  const reported = useReported();
  return (
    <NameForm
      action={t("files.save")}
      before={name}
      onDone={onDone}
      onSave={(next) => reported(move({ id, folder, name: next }))}
    />
  );
}
