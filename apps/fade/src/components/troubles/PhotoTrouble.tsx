import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { fileTroubleAtom, troubleKeys } from "../../lib/photos/file-trouble";

/** Tells what is wrong with the photo on screen. */
export function PhotoTrouble({
  fileItem,
  isToldThere = false,
}: {
  fileItem: FileItem;
  /** Whether that stands in the place of the photo. */
  isToldThere?: boolean;
}) {
  const t = useWords();
  const trouble = useAtomValue(fileTroubleAtom(fileItem));
  const keys = trouble && troubleKeys[trouble];
  useTrouble(
    keys
      ? {
          id: `photo:${fileItem.key}`,
          label: t(keys.label),
          isToldThere,
          spot: "photos",
          what: t(keys.what, { name: fileItem.name }),
          help: t(keys.help),
        }
      : undefined,
  );
  return null;
}
