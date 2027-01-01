import type { FileItem } from "../../lib/photos/fs";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useAtomValue } from "@effect/atom-react";
import { WarningIcon } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { fileTroubleAtom, troubleKeys } from "../../lib/photos/file-trouble";

/** On a small photo, a warning sign when something is wrong with its file. */
export function TroubleMark({
  fileItem,
  id,
}: {
  fileItem: FileItem;
  /** What the photo is described by, for who can't see the mark. */
  id: string;
}) {
  const t = useWords();
  const trouble = useAtomValue(fileTroubleAtom(fileItem));
  if (!trouble) return null;
  const { what, help } = troubleKeys[trouble];
  const words = `${t(what, { name: fileItem.name })} ${t(help)}`;
  return (
    <Tooltip content={words}>
      <span
        id={id}
        className="bg-surface pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full"
      >
        <WarningIcon />
        <span className="sr-only">{words}</span>
      </span>
    </Tooltip>
  );
}
