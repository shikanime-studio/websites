import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { addFilesAtom, addingAtom } from "../../lib/files/files-atoms";
import { useReported } from "../useReported";

/** Adds files to a folder, one batch at a time. */
export function useAddFiles(folder: string | undefined) {
  const add = useAtomSet(addFilesAtom, { mode: "promiseExit" });
  const isAdding = useAtomValue(addingAtom) !== null;
  const reported = useReported();
  return (files: readonly File[]) => {
    if (files.length > 0 && !isAdding) void reported(add({ folder, files }));
  };
}
