import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWords } from "../../i18n/messages";
import { fileTroubleAtom, troubleKeys } from "../../lib/photos/file-trouble";

/** Tells what is wrong with the photo on screen. */
export function PhotoTrouble({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const trouble = useAtomValue(fileTroubleAtom(fileItem));
  const keys = trouble && troubleKeys[trouble];
  useAttention(
    keys
      ? {
          id: "photo",
          what: t(keys.what, { name: fileItem.name }),
          help: t(keys.help),
        }
      : undefined,
  );
  return null;
}
