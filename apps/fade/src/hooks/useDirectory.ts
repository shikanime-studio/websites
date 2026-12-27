import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Effect } from "effect";
import { useCallback } from "react";
import { pickDirectory, pickFiles } from "../lib/fs";
import {
  addFiles,
  folderPlace,
  keepStorage,
  openBrowserPlace,
} from "../lib/place";
import { openPlaceAtom, selectedNameAtom } from "../lib/ui-atoms";

/**
 * React binding only: the pickers and their outcomes live in lib, the open
 * place lives in the graph. What stays here is the design-system part — the
 * toast.
 */
export function useDirectory() {
  const toast = useToast();
  const setPlace = useAtomSet(openPlaceAtom);
  const setName = useAtomSet(selectedNameAtom);
  /** Without it, files are chosen and copied instead. */
  const canOpenFolders =
    typeof window !== "undefined" && "showDirectoryPicker" in window;

  const select = useCallback(() => {
    const fail = (body: string) =>
      Effect.sync(() => {
        toast({ body, type: "error" });
      });
    const openFolder = pickDirectory.pipe(
      Effect.flatMap((handle) =>
        Effect.sync(() => {
          // Another folder, or the same one from its start.
          setName(null);
          setPlace(folderPlace(handle));
        }),
      ),
      Effect.catchTags({
        PickCancelled: () => Effect.void,
        PickerMissing: () => Effect.void,
        PickFailed: () =>
          fail("Failed to open that directory. Try a different one."),
      }),
    );
    const chooseFiles = Effect.gen(function* () {
      const files = yield* pickFiles;
      if (files.length === 0) return;
      // Firefox asks the user, and the photos do not wait for the answer.
      yield* Effect.forkDetach(keepStorage);
      const place = yield* openBrowserPlace;
      const [first = null] = yield* addFiles(place, files).pipe(
        // Those before the one that failed are there.
        Effect.tapError(() => Effect.sync(() => setPlace(place))),
      );
      setName(first);
      setPlace(place);
    }).pipe(
      Effect.catch((error) =>
        fail(
          error._tag === "Full"
            ? "This browser has no more room for photos. Remove some first."
            : "Not every photo could be added. Try again.",
        ),
      ),
    );
    return Effect.runPromise(canOpenFolders ? openFolder : chooseFiles);
  }, [canOpenFolders, setPlace, setName, toast]);

  return { select, canOpenFolders };
}
