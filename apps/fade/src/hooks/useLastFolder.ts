import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { askForFolder } from "../lib/folder-store";
import { directoryHandleAtom, waitingFolderAtom } from "../lib/ui-atoms";

/** The folder that is one question away from being open again, if any. */
export function useLastFolder() {
  const folder = useAtomValue(waitingFolderAtom);
  const open = useAtomSet(directoryHandleAtom);
  return (
    folder && {
      name: folder.name,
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
