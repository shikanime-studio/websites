import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { Effect } from "effect";
import { useCallback } from "react";
import { pickDirectory } from "../lib/fs";
import { directoryHandleAtom } from "../lib/ui-atoms";

/**
 * React binding only: the picker and its outcomes live in lib/fs, the handle
 * lives in the graph. What stays here is the design-system part — the toast.
 */
export function useDirectory() {
  const toast = useToast();
  const handle = useAtom(directoryHandleAtom)[0];
  const setHandle = useAtomSet(directoryHandleAtom);
  const isSupported =
    typeof window !== "undefined" && "showDirectoryPicker" in window;

  const select = useCallback(
    () =>
      pickDirectory.pipe(
        Effect.map((picked) => setHandle(picked)),
        Effect.catchTags({
          PickCancelled: () => Effect.void,
          PickerMissing: () =>
            Effect.logWarning("This browser cannot open local folders."),
          PickFailed: () =>
            Effect.sync(() => {
              toast({
                body: "Failed to open that directory. Try a different one.",
                type: "error",
              });
            }),
        }),
        Effect.runPromise,
      ),
    [setHandle, toast],
  );

  return { handle, select, isSupported };
}
