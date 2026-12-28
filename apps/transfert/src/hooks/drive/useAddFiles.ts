import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { useReported } from "./useReported";

/** Adds files to a folder of the drive on the page, one batch at a time. */
export function useAddFiles(folder: string | undefined) {
  const { atoms, canAdd } = useDrivePlace();
  const add = useAtomSet(atoms.addFiles, { mode: "promiseExit" });
  const isAdding = useAtomValue(atoms.adding) !== null;
  const reported = useReported();
  return {
    isAdding,
    canAdd: canAdd && !isAdding,
    addFiles: (files: readonly File[]) => {
      if (files.length > 0) void reported(add({ folder, files }));
    },
  };
}
