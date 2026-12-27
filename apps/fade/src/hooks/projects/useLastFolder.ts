import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { askForFolder } from "../../lib/projects/folder-store";
import { openPlaceAtom, waitingFolderAtom } from "../../lib/ui-atoms";

/** The folder that is one question away from being open again, if any. */
export function useLastFolder() {
  const t = useWords();
  const folder = useAtomValue(waitingFolderAtom);
  const open = useAtomSet(openPlaceAtom);
  return (
    folder && {
      name: folder.isOwn ? t("photos.here") : folder.name,
      reopen: () =>
        askForFolder(folder).pipe(
          Effect.tap((isAllowed) =>
            Effect.sync(() => {
              if (isAllowed) open(folder);
            }),
          ),
          Effect.asVoid,
          Effect.runPromise,
        ),
    }
  );
}
